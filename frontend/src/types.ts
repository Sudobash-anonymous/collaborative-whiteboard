export interface User {
  id: string;
  name: string;
  color: string;
}

export interface DrawingData {
  type: string;
  x: number;
  y: number;
  color: string;
  width: number;
}

export interface CanvasObject {
  id: string;
  type: string;
  left: number;
  top: number;
  width: number;
  height: number;
  fill?: string;
  stroke?: string;
  strokeWidth?: number;
  text?: string;
}