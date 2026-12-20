use crate::db::AppState;
use tauri::State;

const DRIVE_FILES_URL: &str = "https://www.googleapis.com/drive/v3/files";
const DRIVE_UPLOAD_URL: &str = "https://www.googleapis.com/upload/drive/v3/files";

#[derive(Debug, serde::Serialize, serde::Deserialize)]
pub struct DriveFile {
    pub id: String,
    pub name: String,
    pub size: Option<String>,
    pub modified_time: Option<String>,
}

/// List files in appDataFolder.
pub async fn list_appdata_files(access_token: &str) -> Result<Vec<DriveFile>, String> {
    let client = reqwest::Client::new();
    let res = client
        .get(DRIVE_FILES_URL)
        .bearer_auth(access_token)
        .query(&[
            ("spaces", "appDataFolder"),
            ("fields", "files(id,name,size,modifiedTime)"),
        ])
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("drive list HTTP {}: {}", status, body));
    }

    let v: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;
    let files = v
        .get("files")
        .and_then(|f| f.as_array())
        .map(|arr| {
            arr.iter()
                .filter_map(|item| {
                    Some(DriveFile {
                        id: item.get("id")?.as_str()?.to_string(),
                        name: item.get("name")?.as_str()?.to_string(),
                        size: item.get("size").and_then(|s| s.as_str()).map(String::from),
                        modified_time: item
                            .get("modifiedTime")
                            .and_then(|s| s.as_str())
                            .map(String::from),
                    })
                })
                .collect()
        })
        .unwrap_or_default();
    Ok(files)
}

/// Find a specific file by name in appDataFolder.
pub async fn find_file(access_token: &str, name: &str) -> Result<Option<DriveFile>, String> {
    let files = list_appdata_files(access_token).await?;
    Ok(files.into_iter().find(|f| f.name == name))
}

/// Create new file in appDataFolder with initial content (multipart).
pub async fn create_file(
    access_token: &str,
    name: &str,
    content: Vec<u8>,
) -> Result<DriveFile, String> {
    let meta = serde_json::json!({
        "name": name,
        "parents": ["appDataFolder"]
    });

    // Build multipart manually (simpler than mime crate)
    let boundary = "asatest-boundary-7MA4YWxkTrZu0gW";
    let mut body = Vec::new();
    body.extend_from_slice(format!("--{}\r\n", boundary).as_bytes());
    body.extend_from_slice(b"Content-Type: application/json; charset=UTF-8\r\n\r\n");
    body.extend_from_slice(meta.to_string().as_bytes());
    body.extend_from_slice(format!("\r\n--{}\r\n", boundary).as_bytes());
    body.extend_from_slice(b"Content-Type: application/zip\r\n\r\n");
    body.extend_from_slice(&content);
    body.extend_from_slice(format!("\r\n--{}--\r\n", boundary).as_bytes());

    let client = reqwest::Client::new();
    let res = client
        .post(DRIVE_UPLOAD_URL)
        .bearer_auth(access_token)
        .query(&[("uploadType", "multipart")])
        .header(
            "Content-Type",
            format!("multipart/related; boundary={}", boundary),
        )
        .body(body)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("drive upload HTTP {}: {}", status, body));
    }

    let v: serde_json::Value = res.json().await.map_err(|e| e.to_string())?;
    Ok(DriveFile {
        id: v
            .get("id")
            .and_then(|s| s.as_str())
            .unwrap_or("")
            .to_string(),
        name: v
            .get("name")
            .and_then(|s| s.as_str())
            .unwrap_or("")
            .to_string(),
        size: v.get("size").and_then(|s| s.as_str()).map(String::from),
        modified_time: v
            .get("modifiedTime")
            .and_then(|s| s.as_str())
            .map(String::from),
    })
}

/// Update existing file's content.
pub async fn update_file(
    access_token: &str,
    file_id: &str,
    content: Vec<u8>,
) -> Result<(), String> {
    let url = format!("{}/{}", DRIVE_UPLOAD_URL, file_id);
    let client = reqwest::Client::new();
    let res = client
        .patch(&url)
        .bearer_auth(access_token)
        .query(&[("uploadType", "media")])
        .header("Content-Type", "application/zip")
        .body(content)
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("drive update HTTP {}: {}", status, body));
    }
    Ok(())
}

/// Download file content.
pub async fn download_file(access_token: &str, file_id: &str) -> Result<Vec<u8>, String> {
    let url = format!("{}/{}", DRIVE_FILES_URL, file_id);
    let client = reqwest::Client::new();
    let res = client
        .get(&url)
        .bearer_auth(access_token)
        .query(&[("alt", "media")])
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("drive download HTTP {}: {}", status, body));
    }

    res.bytes()
        .await
        .map(|b| b.to_vec())
        .map_err(|e| e.to_string())
}

/// Update file metadata (name).
#[allow(dead_code)]
pub async fn update_metadata(access_token: &str, file_id: &str, name: &str) -> Result<(), String> {
    let url = format!("{}/{}", DRIVE_FILES_URL, file_id);
    let client = reqwest::Client::new();
    let res = client
        .patch(&url)
        .bearer_auth(access_token)
        .json(&serde_json::json!({ "name": name }))
        .send()
        .await
        .map_err(|e| e.to_string())?;

    if !res.status().is_success() {
        let status = res.status();
        let body = res.text().await.unwrap_or_default();
        return Err(format!("drive patch meta HTTP {}: {}", status, body));
    }
    Ok(())
}

#[derive(Debug, serde::Serialize)]
pub struct RemoteFileInfo {
    pub exists: bool,
    pub size: Option<u64>,
    pub modified_time: Option<String>,
}

#[tauri::command]
pub async fn drive_remote_info(
    file_name: String,
    state: State<'_, AppState>,
) -> Result<RemoteFileInfo, String> {
    let token = crate::commands::oauth::get_access_token(&state).await?;
    match find_file(&token, &file_name).await? {
        Some(f) => Ok(RemoteFileInfo {
            exists: true,
            size: f.size.and_then(|s| s.parse().ok()),
            modified_time: f.modified_time,
        }),
        None => Ok(RemoteFileInfo {
            exists: false,
            size: None,
            modified_time: None,
        }),
    }
}
