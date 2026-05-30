# Blueprint & Architecture: CueMaster POS

**Version**: v1.0.1  
**Last Updated**: 2026-05-31  

CueMaster POS is a high-performance, premium desktop cashier billing and integrated Lounge F&B point-of-sale system tailored for modern billiard arenas. Built on a robust, local-first architecture, it ensures maximum reliability even during internet outages, coupled with automated hardware IoT controls.

---

## 🛠️ Technology Stack

- **Frontend**: React 19, Vite 6, TypeScript, Tailwind CSS v4, Lucide Icons.
- **Backend / Native Host**: Rust, Tauri v2.
- **Database Layer**: SQLite (via `rusqlite` with static bundler integration).
- **Date/Time Parsing**: `chrono` crate (with Serde serialization features).
- **IoT Integration**: Local HTTP/JSON REST API communications with ESP32-based multi-channel relay modules.

---

## 🏛️ Database Schema (SQLite Local-First)

The local SQLite database (`cuemaster.db`) is structured to optimize transactional speed and allow reliable schema-less F&B array persistence within structured sessions.

```mermaid
erDiagram
    outlets ||--o{ billiard_tables : "manages"
    billiard_tables ||--o{ billing_sessions : "hosts"
    billing_sessions ||--o| fb_orders : "contains"

    outlets {
        text id PK
        text name
        text address
        text phone
    }

    billiard_tables {
        integer id PK
        text outlet_id FK
        text table_number
        text status
        text type
        real rate_per_hour
        integer iot_relay_channel
    }

    billing_sessions {
        text id PK
        integer table_id FK
        text customer_name
        text start_time
        text end_time
        text billing_mode
        integer limit_minutes
        text status
        real total_duration_cost
    }

    fb_orders {
        text id PK
        text session_id FK
        text order_status
        real total_fb_cost
        text items_json
        text created_at
    }
```

### 1. Table: `outlets`
Stores info about the local branch.
- `id` (TEXT PRIMARY KEY)
- `name` (TEXT NOT NULL)
- `address` (TEXT)
- `phone` (TEXT)

### 2. Table: `billiard_tables`
Tracks physical table details, rates, and active states.
- `id` (INTEGER PRIMARY KEY)
- `outlet_id` (TEXT NOT NULL)
- `table_number` (TEXT NOT NULL)
- `status` (TEXT: `AVAILABLE`, `OCCUPIED`, `WARNING`, `CLEANING`, `MAINTENANCE`)
- `type` (TEXT: `STANDARD`, `VIP`, `VVIP`)
- `rate_per_hour` (REAL NOT NULL)
- `iot_relay_channel` (INTEGER NOT NULL)

### 3. Table: `billing_sessions`
Logs active and completed client sessions.
- `id` (TEXT PRIMARY KEY)
- `table_id` (INTEGER NOT NULL, FK)
- `customer_name` (TEXT)
- `start_time` (TEXT NOT NULL, ISO String format)
- `end_time` (TEXT, ISO String format)
- `billing_mode` (TEXT: `OPEN_TIME`, `LIMIT_TIME`)
- `limit_minutes` (INTEGER)
- `status` (TEXT: `ACTIVE`, `COMPLETED`, `PAUSED`)
- `total_duration_cost` (REAL DEFAULT 0)

### 4. Table: `fb_orders`
Stores order sheets for food, beverages, and snacks associated with active billiard play.
- `id` (TEXT PRIMARY KEY)
- `session_id` (TEXT, FK)
- `order_status` (TEXT: `DRAFT_PENDING`, `PREPARING`, `SERVED`, `CANCELLED`)
- `total_fb_cost` (REAL DEFAULT 0)
- `items_json` (TEXT, JSON array representation of ordered items for flexible schema handling)
- `created_at` (TEXT)

---

## ⚡ IoT Relay Controller Architecture

To automate operations and eliminate manual operator errors, CueMaster POS features native hardware integration using multi-channel relays triggered by ESP32 microcontrollers.

1. **Activation (Mulai Sesi)**: Setting a table to `OCCUPIED` sends a POST request (`{ "channel": X, "state": "ON" }`) to the local ESP32 controller IP. The relay closes, turning ON the table's overhead lighting.
2. **Warning / Time's Up (Limit Selesai)**: For `LIMIT_TIME` prepayments, an automated system checks remaining play duration every second. When sisa waktu hits 0, a signal `{"state": "OFF"}` is dispatched, switching off the overhead light automatically to signal session termination.
3. **Checkout (Selesai Bermain)**: The cashier prints the consolidated receipt and completes payment, setting the table to `CLEANING` mode and maintaining the lighting state to `OFF`.

---

## 🔄 Tauri IPC Command Registry

- `toggle_iot_relay(ip, channel, state)`: Dispatches HTTP POST payload to the ESP32 relay module.
- `get_billiard_tables()`: Resolves all billiard tables and their active state objects.
- `start_billiard_session(table_id, customer_name, billing_mode, limit_minutes)`: Initializes a database record inside `billing_sessions` and triggers the IoT lamp relay.
- `stop_billiard_session(table_id, duration_cost)`: Records final session state, turns off the table lamp, and initiates `CLEANING` mode.
- `save_fb_orders(table_id, orders, total_cost)`: Persists active F&B orders as serialized JSON to `fb_orders`.
- `clear_table_cleaning(table_id)`: Transitions a cleaned table back to `AVAILABLE` status.
