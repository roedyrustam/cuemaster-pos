use rusqlite::{Connection, Result};
use std::fs;
use std::path::Path;

pub fn init_db() -> Result<()> {
    // Tentukan direktori database lokal di dalam workspace
    let db_dir = "C:/Users/roedy/.gemini/antigravity/scratch/cuemaster-pos";
    if !Path::new(db_dir).exists() {
        fs::create_dir_all(db_dir).map_err(|e| {
            rusqlite::Error::ToSqlConversionFailure(Box::new(e))
        })?;
    }

    let db_path = format!("{}/cuemaster.db", db_dir);
    let conn = Connection::open(&db_path)?;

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
            id TEXT PRIMARY KEY,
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
            table_id TEXT NOT NULL,
            customer_name TEXT,
            start_time TEXT NOT NULL,
            end_time TEXT,
            billing_mode TEXT CHECK(billing_mode IN ('OPEN_TIME', 'LIMIT_TIME')) DEFAULT 'OPEN_TIME',
            limit_minutes INTEGER,
            status TEXT CHECK(status IN ('ACTIVE', 'COMPLETED', 'PAUSED')) DEFAULT 'ACTIVE',
            total_duration_cost REAL DEFAULT 0,
            FOREIGN KEY(table_id) REFERENCES billiard_tables(id)
        )",
        [],
    )?;

    // Buat Tabel Pesanan F&B
    conn.execute(
        "CREATE TABLE IF NOT EXISTS fb_orders (
            id TEXT PRIMARY KEY,
            session_id TEXT,
            order_status TEXT CHECK(order_status IN ('DRAFT_PENDING', 'PREPARING', 'SERVED', 'CANCELLED')) DEFAULT 'DRAFT_PENDING',
            total_fb_cost REAL DEFAULT 0,
            created_at TEXT DEFAULT CURRENT_TIMESTAMP,
            FOREIGN KEY(session_id) REFERENCES billing_sessions(id)
        )",
        [],
    )?;

    println!("[SQLITE] Database initialized successfully at {}", db_path);

    // Insert dummy data jika tabel masih kosong
    let count: i64 = conn.query_row(
        "SELECT COUNT(*) FROM billiard_tables",
        [],
        |row| row.get(0),
    )?;

    if count == 0 {
        println!("[SQLITE] Populating default tables...");
        conn.execute("INSERT INTO outlets (id, name, address, phone) VALUES ('out1', 'CueMaster Hub', 'Sudirman Street No. 42', '021-123456')", [])?;
        
        let tables = vec![
            ("tbl1", "out1", "Meja 01", "STANDARD", 80000.0, 1),
            ("tbl2", "out1", "Meja 02", "STANDARD", 80000.0, 2),
            ("tbl3", "out1", "Meja 03", "STANDARD", 80000.0, 3),
            ("tbl4", "out1", "Meja 04", "STANDARD", 80000.0, 4),
            ("tbl5", "out1", "Meja 05 (VIP)", "VIP", 110000.0, 5),
            ("tbl6", "out1", "Meja 06 (VIP)", "VIP", 110000.0, 6),
            ("tbl7", "out1", "Meja 07 (VVIP)", "VVIP", 150000.0, 7),
            ("tbl8", "out1", "Meja 08 (VVIP)", "VVIP", 150000.0, 8),
        ];

        for t in tables {
            conn.execute(
                "INSERT INTO billiard_tables (id, outlet_id, table_number, type, rate_per_hour, iot_relay_channel) VALUES (?1, ?2, ?3, ?4, ?5, ?6)",
                rusqlite::params![t.0, t.1, t.2, t.3, t.4, t.5],
            )?;
        }
        println!("[SQLITE] 8 billiard tables successfully seeded.");
    }

    Ok(())
}
