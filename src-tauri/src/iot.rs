use reqwest::Client;
use serde::{Deserialize, Serialize};
use std::time::Duration;

#[derive(Serialize, Deserialize, Debug)]
pub struct RelayPayload {
    pub channel: i32,
    pub state: String, // "ON" atau "OFF"
}

#[tauri::command]
pub async fn toggle_iot_relay(ip: String, channel: i32, state: String) -> Result<String, String> {
    let client = Client::builder()
        .timeout(Duration::from_secs(2)) // Timeout cepat agar kasir tidak lag jika IoT mati
        .build()
        .map_err(|e| format!("Failed to create HTTP client: {}", e))?;

    let url = format!("http://{}/api/relay", ip);
    let payload = RelayPayload {
        channel,
        state: state.clone(),
    };

    println!("[IOT-SENDER] Target URL: {} | Payload: {:?}", url, payload);

    match client.post(&url).json(&payload).send().await {
        Ok(response) => {
            if response.status().is_success() {
                Ok(format!(
                    "Successfully switched Relay Channel {} to {}",
                    channel, state
                ))
            } else {
                Err(format!(
                    "ESP32 returned error status: {}",
                    response.status()
                ))
            }
        }
        Err(e) => {
            // Fallback simulator warning log
            let warning_msg = format!(
                "ESP32 relay at {} is unreachable (offline). Error: {}. (Bypassing for testing)",
                ip, e
            );
            println!("[IOT-WARN] {}", warning_msg);
            Err(warning_msg)
        }
    }
}
