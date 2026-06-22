import { Injectable, signal, computed } from "@angular/core";
import { HttpClient } from "@angular/common/http";
import { Router } from "@angular/router";
import { environment } from "../../../environments/environment";

interface LoginResponse {
  accessToken: string;
}

interface TokenPayload {
  sub: string;
  email: string;
  role: string;
  exp: number;
}

@Injectable({ providedIn: "root" })
export class AuthService {
  private readonly tokenKey = "nostromo_token";
  private readonly currentToken = signal<string | null>(this.getStoredToken());

  readonly isAuthenticated = computed(() => {
    const token = this.currentToken();
    if (!token) return false;
    const payload = this.decodeToken(token);
    return payload !== null && payload.exp * 1000 > Date.now();
  });

  readonly userEmail = computed(() => {
    const token = this.currentToken();
    if (!token) return null;
    return this.decodeToken(token)?.email ?? null;
  });

  constructor(
    private readonly http: HttpClient,
    private readonly router: Router,
  ) {}

  login(email: string, password: string) {
    return this.http.post<LoginResponse>(`${environment.apiUrl}/auth/login`, { email, password });
  }

  handleLoginSuccess(response: LoginResponse): void {
    localStorage.setItem(this.tokenKey, response.accessToken);
    this.currentToken.set(response.accessToken);
    this.router.navigate(["/"]);
  }

  logout(): void {
    localStorage.removeItem(this.tokenKey);
    this.currentToken.set(null);
    this.router.navigate(["/login"]);
  }

  /** Devuelve el JWT actual sin validar caducidad (para inyectarlo en URLs de streaming). */
  getToken(): string | null {
    return this.currentToken();
  }

  private getStoredToken(): string | null {
    return localStorage.getItem(this.tokenKey);
  }

  private decodeToken(token: string): TokenPayload | null {
    try {
      const payload = token.split(".")[1];
      return JSON.parse(atob(payload));
    } catch {
      return null;
    }
  }
}
