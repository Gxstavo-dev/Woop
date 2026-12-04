//! Descarga remota de páginas para el autocompletado de ofertas.
//! Corre en Rust (nunca en el webview) con límites anti-SSRF:
//! solo http/https, IPs públicas, timeout, tamaño máximo y redirects validados.

use std::net::{IpAddr, Ipv4Addr, Ipv6Addr, SocketAddr};
use std::time::Duration;

use serde::Serialize;

const MAX_BYTES: usize = 2 * 1024 * 1024;
const TIMEOUT: Duration = Duration::from_secs(10);
const MAX_REDIRECTS: u32 = 3;
const USER_AGENT: &str =
    "woop/0.1 (+https://github.com/Gxstavo-dev/woop; job-offer importer)";

#[derive(Serialize)]
pub struct FetchResult {
    pub html: String,
    pub final_url: String,
    pub status: u16,
    pub truncated: bool,
}

fn is_public_v4(ip: &Ipv4Addr) -> bool {
    !(ip.is_private()
        || ip.is_loopback()
        || ip.is_link_local()
        || ip.is_unspecified()
        || ip.is_broadcast()
        || ip.is_multicast()
        || ip.is_documentation()
        // 100.64.0.0/10 CGNAT, 192.0.0.0/24, 192.0.2.0/24 ya cubierto,
        // 198.18.0.0/15 benchmarking, 240.0.0.0/4 reserved
        || matches!(ip.octets(), [100, 64..=127, _, _])
        || matches!(ip.octets(), [192, 0, 0, _])
        || matches!(ip.octets(), [198, 18..=19, _, _])
        || ip.octets()[0] >= 240)
}

fn is_public_v6(ip: &Ipv6Addr) -> bool {
    !(ip.is_loopback()
        || ip.is_unspecified()
        || ip.is_multicast()
        || ip.is_unique_local()
        || ip.is_unicast_link_local()
        // documentation 2001:db8::/32
        || (ip.segments()[0] == 0x2001 && ip.segments()[1] == 0x0db8))
}

fn is_public_ip(ip: &IpAddr) -> bool {
    match ip {
        IpAddr::V4(v4) => is_public_v4(v4),
        IpAddr::V6(v6) => is_public_v6(v6),
    }
}

/// Valida el esquema y resuelve el host; devuelve las IPs públicas.
async fn resolve_public(url: &reqwest::Url) -> Result<Vec<SocketAddr>, String> {
    if !matches!(url.scheme(), "http" | "https") {
        return Err("solo se permiten URLs http/https".into());
    }
    let host = url
        .host_str()
        .ok_or("la URL no tiene host")?
        .to_string();
    let port = url.port_or_known_default().unwrap_or(443);

    // Host literal IP: validar directamente.
    if let Ok(ip) = host.parse::<IpAddr>() {
        if !is_public_ip(&ip) {
            return Err("la dirección no es pública".into());
        }
        return Ok(vec![SocketAddr::new(ip, port)]);
    }

    // Rechaza nombres que sean localhost o IPs privadas escritas como nombre.
    let lower = host.to_lowercase();
    if lower == "localhost" || lower.ends_with(".localhost") || lower.ends_with(".local") {
        return Err("host no permitido".into());
    }
    if let Ok(ip) = lower.parse::<IpAddr>() {
        if !is_public_ip(&ip) {
            return Err("la dirección no es pública".into());
        }
        return Ok(vec![SocketAddr::new(ip, port)]);
    }

    // DNS: resuelve y exige que TODAS las IPs sean públicas.
    let addrs: Vec<SocketAddr> = tokio::net::lookup_host((host.as_str(), port))
        .await
        .map_err(|_| "no se pudo resolver el dominio".to_string())?
        .collect();
    if addrs.is_empty() {
        return Err("el dominio no resuelve".into());
    }
    if addrs.iter().any(|a| !is_public_ip(&a.ip())) {
        return Err("el dominio resuelve a una dirección no pública".into());
    }
    Ok(addrs)
}

/// GET con límite de bytes, timeout y redirects manuales validados.
#[tauri::command]
pub async fn fetch_url(url: String) -> Result<FetchResult, String> {
    let mut current = reqwest::Url::parse(url.trim())
        .map_err(|_| "URL inválida".to_string())?;

    let mut response = None;
    for _ in 0..=MAX_REDIRECTS {
        let host = current.host_str().unwrap_or("").to_string();
        let addrs = resolve_public(&current).await?;

        // Cliente pineado a las IPs ya validadas (anti DNS-rebinding).
        let mut builder = reqwest::Client::builder()
            .timeout(TIMEOUT)
            .user_agent(USER_AGENT)
            .redirect(reqwest::redirect::Policy::none());
        if host.parse::<IpAddr>().is_err() {
            builder = builder.resolve_to_addrs(&host, &addrs);
        }
        let client = builder.build().map_err(|e| e.to_string())?;

        let resp = client
            .get(current.clone())
            .send()
            .await
            .map_err(|e| format!("no se pudo conectar: {e}"))?;

        let status = resp.status();
        if status.is_redirection() {
            let location = resp
                .headers()
                .get(reqwest::header::LOCATION)
                .and_then(|v| v.to_str().ok())
                .ok_or("redirect sin destino")?;
            current = current
                .join(location)
                .map_err(|_| "redirect inválido".to_string())?;
            continue;
        }
        if !status.is_success() {
            return Err(format!("el servidor respondió HTTP {}", status.as_u16()));
        }
        response = Some(resp);
        break;
    }
    let mut response = response.ok_or("demasiados redirects")?;

    let content_type = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("")
        .to_string();
    let ct_lower = content_type.to_lowercase();
    if !ct_lower.is_empty()
        && !ct_lower.contains("html")
        && !ct_lower.contains("text")
        && !ct_lower.contains("xml")
        && !ct_lower.contains("json")
    {
        return Err(format!("tipo de contenido no soportado: {content_type}"));
    }

    // Lee hasta MAX_BYTES.
    let mut buf: Vec<u8> = Vec::new();
    let mut truncated = false;
    while let Some(chunk) = response
        .chunk()
        .await
        .map_err(|e| format!("error leyendo la respuesta: {e}"))?
    {
        if buf.len() + chunk.len() > MAX_BYTES {
            let take = MAX_BYTES - buf.len();
            buf.extend_from_slice(&chunk[..take]);
            truncated = true;
            break;
        }
        buf.extend_from_slice(&chunk);
    }

    // Decodifica según charset declarado (default UTF-8).
    let charset = content_type
        .split(';')
        .skip(1)
        .filter_map(|p| p.trim().strip_prefix("charset=").map(str::to_string))
        .next()
        .unwrap_or_else(|| "utf-8".into());
    let encoding = encoding_rs::Encoding::for_label(charset.as_bytes())
        .unwrap_or(encoding_rs::UTF_8);
    let (html, _, _) = encoding.decode(&buf);

    Ok(FetchResult {
        html: html.into_owned(),
        final_url: response.url().to_string(),
        status: response.status().as_u16(),
        truncated,
    })
}
