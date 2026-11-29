// The one place the frontend learns where the backend lives.
//
// Set VITE_API_URL in a .env file at the project root (copy .env.example),
// or in the shell before `npm run dev` / `npm run build`. Vite reads it at
// build time. Never write the backend URL anywhere else; import API_BASE_URL.

const DEFAULT_API_URL = 'http://localhost:8000';

const fromEnv = import.meta.env?.VITE_API_URL;

// Strip trailing slashes so `${API_BASE_URL}/api/...` never doubles them.
export const API_BASE_URL = (fromEnv && fromEnv.trim() ? fromEnv.trim() : DEFAULT_API_URL).replace(/\/+$/, '');
