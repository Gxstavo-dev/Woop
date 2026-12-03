// Learn more about Tauri commands at https://tauri.app/develop/calling-rust/
#[tauri::command]
fn greet(name: &str) -> String {
    format!("Hello, {}! You've been greeted from Rust!", name)
}

fn copy_dir_recursive(src: &std::path::Path, dest: &std::path::Path) -> std::io::Result<()> {
    std::fs::create_dir_all(dest)?;
    for entry in std::fs::read_dir(src)? {
        let entry = entry?;
        let file_type = entry.file_type()?;
        let to = dest.join(entry.file_name());
        if file_type.is_dir() {
            copy_dir_recursive(&entry.path(), &to)?;
        } else if file_type.is_file() {
            std::fs::copy(entry.path(), &to)?;
        }
    }
    Ok(())
}

/// Copies a user-picked plugin folder into <appData>/plugins/<id>.
/// Runs in Rust so it is not limited by the fs plugin's path scope.
#[tauri::command]
fn install_plugin_dir(app: tauri::AppHandle, src: String) -> Result<String, String> {
    use tauri::Manager;

    let src_path = std::path::PathBuf::from(&src);
    let manifest_raw = std::fs::read_to_string(src_path.join("manifest.json"))
        .map_err(|e| format!("no se pudo leer manifest.json: {e}"))?;
    let manifest: serde_json::Value = serde_json::from_str(&manifest_raw)
        .map_err(|e| format!("manifest.json inválido: {e}"))?;

    let ty = manifest.get("type").and_then(|v| v.as_str()).unwrap_or("");
    if !matches!(
        ty,
        "lang" | "theme" | "snippets" | "font" | "template"
    ) {
        return Err(
            "type debe ser \"lang\", \"theme\", \"snippets\", \"font\" o \"template\""
                .into(),
        );
    }
    if manifest.get("file").and_then(|v| v.as_str()).is_none() {
        return Err("falta el campo \"file\"".into());
    }
    if ty == "lang" && manifest.get("locale").and_then(|v| v.as_str()).is_none() {
        return Err("un plugin lang requiere \"locale\"".into());
    }

    let raw_id = manifest
        .get("id")
        .and_then(|v| v.as_str())
        .filter(|s| !s.trim().is_empty())
        .map(String::from)
        .or_else(|| {
            src_path
                .file_name()
                .map(|s| s.to_string_lossy().to_string())
        })
        .unwrap_or_else(|| "plugin".into());
    let id: String = raw_id
        .chars()
        .map(|c| {
            if c.is_ascii_alphanumeric() || c == '_' || c == '-' {
                c
            } else {
                '-'
            }
        })
        .collect();
    let id = if id.is_empty() { "plugin".into() } else { id };

    let dest = app
        .path()
        .app_data_dir()
        .map_err(|e| e.to_string())?
        .join("plugins")
        .join(&id);
    if dest.exists() {
        std::fs::remove_dir_all(&dest).map_err(|e| e.to_string())?;
    }
    copy_dir_recursive(&src_path, &dest).map_err(|e| format!("no se pudo copiar: {e}"))?;
    Ok(id)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(
            tauri_plugin_sql::Builder::default()
                .add_migrations(
                    "sqlite:woop.db",
                    vec![
                        tauri_plugin_sql::Migration {
                            version: 1,
                            description: "init",
                            sql: include_str!("../migrations/001_init.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 2,
                            description: "settings avatar",
                            sql: include_str!("../migrations/002_settings_avatar.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 3,
                            description: "settings theme",
                            sql: include_str!("../migrations/003_theme.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 4,
                            description: "appearance settings",
                            sql: include_str!("../migrations/004_appearance.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 5,
                            description: "color theme plugin setting",
                            sql: include_str!("../migrations/005_color_theme.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 6,
                            description: "disabled plugins, drop background settings",
                            sql: include_str!("../migrations/006_plugins.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 7,
                            description: "custom css setting",
                            sql: include_str!("../migrations/007_custom_css.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 8,
                            description: "drop custom css setting",
                            sql: include_str!("../migrations/008_drop_custom_css.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 9,
                            description: "dev mode settings",
                            sql: include_str!("../migrations/009_dev_mode.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 10,
                            description: "active shell plugin",
                            sql: include_str!("../migrations/010_active_shell.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 11,
                            description: "remove dev mode and shell settings",
                            sql: include_str!("../migrations/011_remove_dev_shell.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                        tauri_plugin_sql::Migration {
                            version: 12,
                            description: "pipeline status + status_changed_at",
                            sql: include_str!("../migrations/012_pipeline_status.sql"),
                            kind: tauri_plugin_sql::MigrationKind::Up,
                        },
                    ],
                )
                .build(),
        )
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .invoke_handler(tauri::generate_handler![greet, install_plugin_dir])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
