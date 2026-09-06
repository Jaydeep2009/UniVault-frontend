export interface FileMetadata {
  id: string;
  name: string;
  size: number;
  status: 'UPLOADING' | 'READY' | 'DELETED' | 'FAILED';
  createdAt: string;
  updatedAt: string;
  userId: string;
  folderId?: string;
}

export interface Folder {
  id: string;
  name: string;
  parentFolderId?: string;
  userId: string;
  createdAt: string;
  updatedAt: string;
}

export interface User {
  id: string;
  email: string;
}

export interface AuthResponse {
  userId: string;
  email: string;
  token: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface SignupRequest {
  email: string;
  password: string;
}

export interface GoogleAuthRequest {
  supabaseAccessToken: string;
}
