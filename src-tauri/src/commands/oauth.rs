use crate::db::AppState;
use crate::models::TokenCache;
use jiff::Timestamp;
use rusqlite::params;
use std::time::Duration;
use tauri::State;
use url::form_urlencoded;

const AUTH_URL: &str = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL: &str = "https://oauth2.googleapis.com/token";
const USERINFO_URL: &str = "https://www.googleapis.com/oauth2/v1/userinfo";
const SCOPE: &str =
    "https://www.googleapis.com/auth/drive.appdata https://www.googleapis.com/auth/userinfo.email";

fn client_id() -> Option<&'static str> {
    option_env!("GOOGLE_CLIENT_ID").filter(|s| !s.is_empty())
}
fn client_secret() -> Option<&'static str> {
    option_env!("GOOGLE_CLIENT_SECRET").filter(|s| !s.is_empty())
}

pub fn is_configured() -> bool {
    client_id().is_some() && client_secret().is_some()
}

// --- open_browser: platform-specific ---
// Android needs Intent-based browser launch which isn't implemented yet.
// Returning a clear error here prevents confusing timeouts (waiting 5 min for callback
// from a browser that never opened).

#[cfg(target_os = "android")]
fn open_browser(_url: &str) -> Result<(), String> {
    Err("Google sign-in is not available on Android yet. \
         Open the same URL manually on another device or use desktop."
        .into())
}

#[cfg(not(target_os = "android"))]
fn open_browser(url: &str) -> Result<(), String> {
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", url])
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(url)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    Ok(())
}

fn gen_state() -> String {
    let nanos = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_nanos())
        .unwrap_or(0);
    format!("{:x}{:x}", nanos, std::process::id())
}

fn build_auth_url(port: u16, state: &str) -> String {
    let redirect = format!("http://127.0.0.1:{}/callback", port);
    let params = [
        ("client_id", client_id().unwrap_or("")),
        ("redirect_uri", &redirect),
        ("response_type", "code"),
        ("scope", SCOPE),
        ("state", state),
        ("access_type", "offline"),
        ("prompt", "consent"),
    ];
    let qs: String = params
        .iter()
        .map(|(k, v)| format!("{}={}", k, url_encode(v)))
        .collect::<Vec<_>>()
        .join("&");
    format!("{}?{}", AUTH_URL, qs)
}

fn url_encode(s: &str) -> String {
    form_urlencoded::byte_serialize(s.as_bytes()).collect()
}

fn obtain_auth_code(state: &str) -> Result<(String, u16), String> {
    let server =
        tiny_http::Server::http("127.0.0.1:0").map_err(|e| format!("bind failed: {}", e))?;
    let addr = server.server_addr().to_ip().ok_or("no ip addr")?;
    let port = addr.port();

    let auth_url = build_auth_url(port, state);
    open_browser(&auth_url)?;

    let deadline = std::time::Instant::now() + Duration::from_secs(300);

    loop {
        let remaining = deadline.saturating_duration_since(std::time::Instant::now());
        if remaining.is_zero() {
            return Err("OAuth timeout (5 minutes)".into());
        }

        let request = match server.recv_timeout(remaining) {
            Ok(Some(r)) => r,
            Ok(None) => continue,
            Err(e) => return Err(format!("server error: {}", e)),
        };

        let url_str = request.url().to_string();

        if !url_str.starts_with("/callback") {
            let resp = tiny_http::Response::from_string("Not found").with_status_code(404);
            let _ = request.respond(resp);
            continue;
        }

        let query = url_str.split('?').nth(1).unwrap_or("");
        let mut code: Option<String> = None;
        let mut returned_state: Option<String> = None;
        let mut error: Option<String> = None;

        for (k, v) in form_urlencoded::parse(query.as_bytes()) {
            match k.as_ref() {
                "code" => code = Some(v.into_owned()),
                "state" => returned_state = Some(v.into_owned()),
                "error" => error = Some(v.into_owned()),
                _ => {}
            }
        }

        if let Some(err) = error {
            let html = format!(
                "<!DOCTYPE html><html><head><title>AsaTest</title></head>\
                 <body style='font-family:system-ui;text-align:center;padding:40px'>\
                 <h1>❌ Login dibatalkan</h1><p>Error: {}</p>\
                 <p>Kamu bisa menutup tab ini.</p></body></html>",
                err
            );
            let resp = tiny_http::Response::from_string(html).with_header(
                tiny_http::Header::from_bytes(
                    &b"Content-Type"[..],
                    &b"text/html; charset=utf-8"[..],
                )
                .unwrap(),
            );
            let _ = request.respond(resp);
            return Err(format!("OAuth denied: {}", err));
        }

        if returned_state.as_deref() != Some(state) {
            let html = "<h1>❌ State tidak cocok</h1>";
            let resp = tiny_http::Response::from_string(html);
            let _ = request.respond(resp);
            return Err("OAuth state mismatch".into());
        }

        let code = code.ok_or("no code in callback")?;

        let html = "<!DOCTYPE html><html><head><title>AsaTest</title></head>\
                    <body style='font-family:system-ui;text-align:center;padding:40px'>\
                    <h1>✅ Berhasil</h1>\
                    <p>Kamu sudah login. Silakan tutup tab ini dan kembali ke AsaTest.</p>\
                    </body></html>";
        let resp = tiny_http::Response::from_string(html).with_header(
            tiny_http::Header::from_bytes(&b"Content-Type"[..], &b"text/html; charset=utf-8"[..])
                .unwrap(),
        );
        let _ = request.respond(resp);

        return Ok((code, port));
    }
}

#[derive(Debug, serde::Deserialize)]
struct TokenResponse {
    access_token: String,
    refresh_token: Option<String>,
    expires_in: Option<i64>,
}

async fn exchange_code(code: &str, port: u16) -> Result<TokenResponse, String> {
    let redirect = format!("http://127.0.0.1:{}/callback", port);
    let params = [
        ("code", code),
        ("client_id", client_id().ok_or("client_id not configured")?),
        (
            "client_secret",
            client_secret().ok_or("client_secret not configured")?,
        ),
        ("redirect_uri", redirect.as_str()),
        ("grant_type", "authorization_code"),
    ];

    let client = reqwest::Client::new();
    let res = client
        .post(TOKEN_URL)
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("token exchange failed: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("token exchange HTTP {}: {}", status, body));
    }

    res.json::<TokenResponse>().await.map_err(|e| e.to_string())
}

async fn fetch_email(access_token: &str) -> Result<String, String> {
    let client = reqwest::Client::new();
    let res = client
        .get(USERINFO_URL)
        .bearer_auth(access_token)
        .send()
        .await
        .map_err(|e| e.to_string())?;
    if !res.status().is_success() {
        return Err(format!("userinfo HTTP {}", res.status()));
    }
    let v: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;
    v.get("email")
        .and_then(|e| e.as_str())
        .map(String::from)
        .ok_or_else(|| "no email in response".into())
}

fn save_refresh_token(
    state: &State<AppState>,
    refresh_token: &str,
    email: &str,
) -> Result<(), String> {
    let conn = state.db.lock().map_err(|e| e.to_string())?;
    let now = Timestamp::now().to_string();
    for (k, v) in [
        ("google_refresh_token", refresh_token.to_string()),
        ("google_email", email.to_string()),
        ("google_signed_in_at", now),
    ] {
        conn.execute(
            "INSERT INTO settings (key, value) VALUES (?1, ?2)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value",
            params![k, v],
        )
        .map_err(|e| e.to_string())?;
    }
    Ok(())
}

#[tauri::command]
pub async fn google_sign_in(state: State<'_, AppState>) -> Result<String, String> {
    if !is_configured() {
        return Err("Google Drive sync tidak dikonfigurasi di build ini. \
                    Register OAuth client di Google Cloud Console dan set \
                    GOOGLE_CLIENT_ID + GOOGLE_CLIENT_SECRET lalu rebuild."
            .into());
    }

    let oauth_state = gen_state();
    let (code, port) = tokio::task::spawn_blocking(move || obtain_auth_code(&oauth_state))
        .await
        .map_err(|e| format!("task join: {}", e))??;

    let tokens = exchange_code(&code, port).await?;
    let refresh = tokens.refresh_token.ok_or(
        "no refresh_token returned (try revoking app access in Google Account and login again)",
    )?;

    let email = fetch_email(&tokens.access_token).await?;
    save_refresh_token(&state, &refresh, &email)?;

    {
        let mut cache = state.token_cache.lock().map_err(|e| e.to_string())?;
        let expires_at = Timestamp::now().as_second() + tokens.expires_in.unwrap_or(3600) - 300;
        *cache = Some(TokenCache {
            access_token: tokens.access_token,
            expires_at_unix: expires_at,
        });
    }

    Ok(email)
}

#[tauri::command]
pub fn google_sign_out(state: State<AppState>) -> Result<(), String> {
    {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        for k in [
            "google_refresh_token",
            "google_email",
            "google_signed_in_at",
            "google_last_sync",
        ] {
            conn.execute("DELETE FROM settings WHERE key = ?1", params![k])
                .map_err(|e| e.to_string())?;
        }
    }
    {
        let mut cache = state.token_cache.lock().map_err(|e| e.to_string())?;
        *cache = None;
    }
    Ok(())
}

pub async fn get_access_token(state: &State<'_, AppState>) -> Result<String, String> {
    {
        let cache = state.token_cache.lock().map_err(|e| e.to_string())?;
        if let Some(c) = cache.as_ref() {
            if c.expires_at_unix > Timestamp::now().as_second() {
                return Ok(c.access_token.clone());
            }
        }
    }

    let refresh_token: String = {
        let conn = state.db.lock().map_err(|e| e.to_string())?;
        conn.query_row(
            "SELECT value FROM settings WHERE key = 'google_refresh_token'",
            [],
            |row| row.get(0),
        )
        .map_err(|_| "not signed in".to_string())?
    };

    let params = [
        ("client_id", client_id().ok_or("client_id missing")?),
        (
            "client_secret",
            client_secret().ok_or("client_secret missing")?,
        ),
        ("refresh_token", refresh_token.as_str()),
        ("grant_type", "refresh_token"),
    ];

    let client = reqwest::Client::new();
    let res = client
        .post(TOKEN_URL)
        .form(&params)
        .send()
        .await
        .map_err(|e| format!("refresh failed: {}", e))?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("refresh HTTP {}: {}", status, body));
    }

    let tokens: TokenResponse = res.json().await.map_err(|e| e.to_string())?;

    {
        let mut cache = state.token_cache.lock().map_err(|e| e.to_string())?;
        let expires_at = Timestamp::now().as_second() + tokens.expires_in.unwrap_or(3600) - 300;
        *cache = Some(TokenCache {
            access_token: tokens.access_token.clone(),
            expires_at_unix: expires_at,
        });
    }

    Ok(tokens.access_token)
}
