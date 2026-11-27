export interface PanelProps {
  [key: string]: string;
}

export interface PanelEntry {
  id: string;
  visible: boolean;
  props: PanelProps;
}
