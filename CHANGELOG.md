# Changelog: CueMaster POS

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

---

## [1.0.1] - 2026-05-31

### Added
- Integrated standard vector `icon.svg` asset containing a customized 8-ball billiard theme.
- Generated all multi-platform Tauri application assets (stored inside `src-tauri/icons`), including required `.ico`, `.icns`, and scaling `.png` graphics.
- Incorporated the `chrono` date/time library dependency to the Rust native backend dependencies list.
- Created architectural blueprint documentation (`BLUEPRINT.md`) charting the database layouts, entity relationship configurations, and IoT network flows.

### Fixed
- Fixed critical Tauri desktop compilation failure due to missing Windows resource (`icons/icon.ico`) directory structure.
- Corrected type signature mismatched compilation errors inside `src-tauri/src/db.rs` query mapped tuple, ordering `billing_mode` (String) and `limit_minutes` (Option<i32>) correctly.
- Added explicit compiler warning suppression `#[allow(non_snake_case)]` to serializable structs inside `db.rs` to clean up Rust compilation diagnostics while maintaining frontend JS compatibility.
