
export interface ImagePosition {
  x: number;
  y: number;
  scale: number;
}

export type OutfitTheme = 
  | 'KOREAN_UNIFORM' 
  | 'GRYFFINDOR' 
  | 'SLYTHERIN' 
  | 'RAVENCLAW' 
  | 'HUFFLEPUFF'
  | 'JAPANESE_MAGAZINE';

export type SelfiePose = 
  | 'STANDARD'
  | 'FINGER_HEART'
  | 'CHEEK_POKE'
  | 'PEACE_SIGN'
  | 'CHIN_SUPPORT'
  | 'INTERLACED_HANDS'
  | 'RAPPER_MOUTH_COVER'
  | 'SHRUG_SHOULDER'
  | 'GENTLE_CHIN_TOUCH'
  | 'PALM_CHEEK_SUPPORT'
  | 'JACKY_HEUNG_POSE'
  | 'COLLAR_BUTTON_TWIST'
  | 'DOUBLE_PEACE'
  | 'DOUBLE_CHEEK_HEART'
  | 'BACK_TO_BACK_LEAN'
  | 'LOW_ANGLE_DUO';

export type StripLayout = '1X4' | '2X2' | '3X3' | 'HEART';

export interface ThemeOption {
  id: OutfitTheme;
  name: string;
  icon: string;
  color: string;
  description: string;
}

export interface PoseOption {
  id: SelfiePose;
  name: string;
  icon: string;
}

export enum AppState {
  IDLE = 'IDLE',
  EDITING = 'EDITING',
  SELECT_THEME = 'SELECT_THEME',
  GENERATING = 'GENERATING',
  SUCCESS = 'SUCCESS'
}
