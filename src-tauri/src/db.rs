use rusqlite::{Connection, Result, params};
use serde::{Deserialize, Serialize};
use std::fs;
use std::path::Path;
use std::time::{SystemTime, UNIX_EPOCH};

// Structs untuk serialisasi ke JSON (Frontend)
#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DbFBItem {
    pub id: String,
    pub name: String,
    pub category: String,
    pub price: f64,
}

#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DbOrderItem {
    pub item: DbFBItem,
    pub quantity: i32,
}

#[allow(non_snake_case)]
#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DbSession {
    pub customerName: String,
    pub startTime: String, // ISO String
    pub billingMode: String,
    pub limitMinutes: Option<i32>,
    pub elapsedSeconds: i32,
    pub fbOrders: Vec<DbOrderItem>,
}

#[allow(non_snake_case)]
#[derive(Serialize, Deserialize, Debug, Clone)]
pub struct DbBilliardTable {
    pub id: i32,
    pub number: String,
    pub r#type: String,
    pub ratePerHour: f64,
    pub status: String,
    pub iotRelayChannel: i32,
    pub session: Option<DbSession>,
}

fn get_connection() -> Result<Connection> {
    let db_path = "C:/Users/roedy/.gemini/antigravity/scratch/cuemaster-pos/cuemaster.db";
    Connection::open(db_path)
}

pub fn init_db() -> Result<()> {
    let db_dir = "C:/Users/roedy/.gemini/antigravity/scratch/cuemaster-pos";
    if !Path::new(db_dir).exists() {
        fs::create_dir_all(db_dir).map_err(|e| {
            rusqlite::Error::ToSqlConversionFailure(Box::new(e))
        })?;
    }

    let conn = get_connection()?;

    // Buat Tabel Outlets
    conn.execute(
        "CREATE TABLE IF NOT EXISTS outlets (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            address TEXT,
            phone TEXT
        )",
        [],
    )?;

    // Buat Tabel Meja Billiard
    conn.execute(
        "CREATE TABLE IF NOT EXISTS billiard_tables (
            id INTEGER PRIMARY KEY,
            outlet_id TEXT NOT NULL,
            table_number TEXT NOT NULL,
            status TEXT CHECK(status IN ('AVAILABLE', 'OCCUPIED', 'WARNING', 'CLEANING', 'MAINTENANCE')) DEFAULT 'AVAILABLE',
            type TEXT CHECK(type IN ('STANDARD', 'VIP', 'VVIP')) DEFAULT 'STANDARD',
            rate_per_hour REAL NOT NULL,
            iot_relay_channel INTEGER NOT NULL
        )",
        [],
    )?;

    // Buat Tabel Sesi Billing Aktif
    conn.execute(
        "CREATE TABLE IF NOT EXISTS billing_sessions (
            id TEXT PRIMARY KEY,
            table_id INTEGER NOT NULL,
            customer_name TEXT,
            start_time TEXT NOT NULL, -- Simpan ISO String
            end_time TEXT,
            billing_mode TEXT CHECK(billing_mode IN ('OPEN_TIME', 'LIMIT_TIME')) DEFAULT 'OPEN_TIME',
            limit_minutes INTEGER,
            status TEXT CHECK(status IN ('ACTIVE', 'COMPLETED', 'PAUSED')) DEFAULT 'ACTIVE',
            total_duration_cost REAL DEFAULT 0,
            FOREIGN KEY(table_id) REFERENCES billiard_tables(id)
        )",
        [],
    )?;

    // Buat Tabel Pesanan F&B (dengan kolom JSON array items_json untuk efisiensi local-first)
    conn.execute(
        "CREATE TABLE IF NOT EXISTS fb_orders (
            id TEXT PRIMARY KEY,
            session_id TEXT,
            order_status TEXT CHECK(order_status IN ('DRAFT_PENDING', 'PREPARING', 'SERVED', 'CANCELLED')) DEFAULT 'DRAFT_PENDING',
            total_fb_cost REAL DEFAULT 0,
            items_json TEXT NOT NULL, -- Kolom JSON Array OrderItem
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(session_id) REFERENCES billing_sessions(id)
        )",
        [],
    )?;

    println!("[SQLITE] Database initialized successfully.");

    // Seeding data contoh jika kosong
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM billiard_tables", [], |row| row.get(0))?;
    if count == 0 {
        println!("[SQLITE] Seeding default billiard tables...");
        conn.execute("INSERT INTO outlets (id, name, address, phone) VALUES ('out1', 'CueMaster Hub', 'Sudirman Street No. 42', '021-123456')", [])?;
        
        let tables = vec![
            (1, "out1", "Meja 01", "STANDARD", 80000.0, 1),
            (2, "out1", "Meja 02", "STANDARD", 80000.0, 2),
            (3, "out1", "Meja 03", "STANDARD", 80000.0, 3),
            (4, "out1", "Meja 04", "STANDARD", 80000.0, 4),
            (5, "out1", "Meja 05 (VIP)", "VIP", 110000.0, 5),
            (6, "out1", "Meja 06 (VIP)", "VIP", 110000.0, 6),
            (7, "out1", "Meja 07 (VVIP)", "VVIP", 150000.0, 7),
            (8, "out1", "Meja 08 (VVIP)", "VVIP", 150000.0, 8),
        ];

        for t in tables {
            conn.execute(
                "INSERT INTO billiard_tables (id, outlet_id, table_number, type, rate_per_hour, iot_relay_channel) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                params![t.0, t.1, t.2, t.3, t.4, t.5],
            )?;
        }
    }

    Ok(())
}

// Helper untuk menghitung durasi terlewat berdasarkan timestamp sekarang
fn calculate_elapsed_seconds(start_time_iso: &str) -> i32 {
    if let Ok(start) = chrono::DateTime::parse_from_rfc3339(start_time_iso) {
        let now = chrono::Utc::now();
        let diff = now.signed_duration_since(start.with_timezone(&chrono::Utc));
        diff.num_seconds() as i32
    } else {
        0
    }
}

#[tauri::command]
pub fn get_billiard_tables() -> Result<Vec<DbBilliardTable>, String> {
    let conn = get_connection().map_err(|e| e.to_string())?;
    let mut stmt = conn
        .prepare("SELECT id, table_number, type, rate_per_hour, status, iot_relay_channel FROM billiard_tables ORDER BY id ASC")
        .map_err(|e| e.to_string())?;

    let table_rows = stmt
        .query_map([], |row| {
            let table_id: i32 = row.get(0)?;
            let number: String = row.get(1)?;
            let r#type: String = row.get(2)?;
            let rate_per_hour: f64 = row.get(3)?;
            let status: String = row.get(4)?;
            let iot_relay_channel: i32 = row.get(5)?;

            Ok((table_id, number, r#type, rate_per_hour, status, iot_relay_channel))
        })
        .map_err(|e| e.to_string())?;

    let mut result_tables = Vec::new();

    for row in table_rows {
        if let Ok((id, number, r#type, rate_per_hour, status, iot_relay_channel)) = row {
            let mut session: Option<DbSession> = None;

            // Jika meja tidak sedang kosong, cari sesi bermain aktif di billing_sessions
            if status == "OCCUPIED" || status == "WARNING" {
                let session_res: Result<(String, String, String, String, Option<i32>), rusqlite::Error> = conn.query_row(
                    "SELECT id, customer_name, start_time, billing_mode, limit_minutes FROM billing_sessions WHERE table_id = ?1 AND status = 'ACTIVE' LIMIT 1",
                    params![id],
                    |s_row| {
                        Ok((
                            s_row.get(0)?,
                            s_row.get(1)?,
                            s_row.get(2)?,
                            s_row.get(3)?,
                            s_row.get(4)?,
                        ))
                    },
                );

                if let Ok((sess_id, customer_name, start_time, billing_mode, limit_minutes)) = session_res {
                    // Cari pesanan F&B untuk sesi sewa aktif ini
                    let mut fb_orders = Vec::new();
                    let fb_res: Result<String, rusqlite::Error> = conn.query_row(
                        "SELECT items_json FROM fb_orders WHERE session_id = ?1 LIMIT 1",
                        params![sess_id],
                        |f_row| f_row.get(0),
                    );

                    if let Ok(items_json) = fb_res {
                        if let Ok(orders) = serde_json::from_str::<Vec<DbOrderItem>>(&items_json) {
                            fb_orders = orders;
                        }
                    }

                    let elapsed_secs = calculate_elapsed_seconds(&start_time);

                    session = Some(DbSession {
                        customerName: customer_name,
                        startTime: start_time,
                        billingMode: billing_mode,
                        limitMinutes: limit_minutes,
                        elapsedSeconds: elapsed_secs,
                        fbOrders: fb_orders,
                    });
                }
            }

            result_tables.push(DbBilliardTable {
                id,
                number,
                r#type,
                ratePerHour: rate_per_hour,
                status,
                iotRelayChannel: iot_relay_channel,
                session,
            });
        }
    }

    Ok(result_tables)
}

#[tauri::command]
pub fn start_billiard_session(
    table_id: i32,
    customer_name: String,
    billing_mode: String,
    limit_minutes: Option<i32>,
) -> Result<String, String> {
    let conn = get_connection().map_err(|e| e.to_string())?;
    
    // Hasilkan UUID/id sekuensial unik untuk sesi sewa
    let now_nanos = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap()
        .as_nanos();
    let session_id = format!("sess_{}", now_nanos);
    
    let now_iso = chrono::Utc::now().to_rfc3339();

    // 1. Simpan sesi aktif ke billing_sessions
    conn.execute(
        "INSERT INTO billing_sessions (id, table_id, customer_name, start_time, billing_mode, limit_minutes, status) VALUES (?1, ?2, ?3, ?4, ?5, ?6, 'ACTIVE')",
        params![session_id, table_id, customer_name, now_iso, billing_mode, limit_minutes],
    ).map_err(|e| e.to_string())?;

    // 2. Ubah status meja billiard ke OCCUPIED
    conn.execute(
        "UPDATE billiard_tables SET status = 'OCCUPIED' WHERE id = ?1",
        params![table_id],
    ).map_err(|e| e.to_string())?;

    println!("[SQLITE] Session {} started for table {}", session_id, table_id);
    Ok(session_id)
}

#[tauri::command]
pub fn stop_billiard_session(
    table_id: i32,
    duration_cost: f64,
) -> Result<String, String> {
    let conn = get_connection().map_err(|e| e.to_string())?;
    let now_iso = chrono::Utc::now().to_rfc3339();

    // 1. Dapatkan Sesi aktif terkait meja
    let session_id: String = conn.query_row(
        "SELECT id FROM billing_sessions WHERE table_id = ?1 AND status = 'ACTIVE' LIMIT 1",
        params![table_id],
        |row| row.get(0),
    ).map_err(|e| format!("No active session found for this table: {}", e))?;

    // 2. Tutup Sesi di billing_sessions
    conn.execute(
        "UPDATE billing_sessions SET status = 'COMPLETED', end_time = ?1, total_duration_cost = ?2 WHERE id = ?3",
        params![now_iso, duration_cost, session_id],
    ).map_err(|e| e.to_string())?;

    // 3. Ubah status meja ke CLEANING
    conn.execute(
        "UPDATE billiard_tables SET status = 'CLEANING' WHERE id = ?1",
        params![table_id],
    ).map_err(|e| e.to_string())?;

    println!("[SQLITE] Session {} successfully completed with table cost {}", session_id, duration_cost);
    Ok(session_id)
}

#[tauri::command]
pub fn save_fb_orders(
    table_id: i32,
    orders: Vec<DbOrderItem>,
    total_cost: f64,
) -> Result<String, String> {
    let conn = get_connection().map_err(|e| e.to_string())?;

    // Dapatkan Sesi aktif terkait meja
    let session_id: String = conn.query_row(
        "SELECT id FROM billing_sessions WHERE table_id = ?1 AND status = 'ACTIVE' LIMIT 1",
        params![table_id],
        |row| row.get(0),
    ).map_err(|e| format!("No active session found for this table: {}", e))?;

    let items_json = serde_json::to_string(&orders).map_err(|e| e.to_string())?;

    // Gunakan REPLACE/INSERT INTO untuk memperbarui daftar F&B pada sesi meja
    conn.execute(
        "INSERT INTO fb_orders (id, session_id, order_status, total_fb_cost, items_json) 
         VALUES (?1, ?2, 'PREPARING', ?3, ?4)
         ON CONFLICT(id) DO UPDATE SET total_fb_cost = excluded.total_fb_cost, items_json = excluded.items_json",
        params![format!("fb_{}", session_id), session_id, total_cost, items_json],
    ).map_err(|e| e.to_string())?;

    println!("[SQLITE] F&B order saved for session {}, total cost {}", session_id, total_cost);
    Ok(session_id)
}

#[tauri::command]
pub fn clear_table_cleaning(table_id: i32) -> Result<String, String> {
    let conn = get_connection().map_err(|e| e.to_string())?;

    // Kembalikan status meja ke AVAILABLE
    conn.execute(
        "UPDATE billiard_tables SET status = 'AVAILABLE' WHERE id = ?1",
        params![table_id],
    ).map_err(|e| e.to_string())?;

    println!("[SQLITE] Table {} successfully cleaned and available.", table_id);
    Ok(format!("Table {} set to AVAILABLE", table_id))
}
