pub async fn get_app_health() -> impl axum::response::IntoResponse {
    let release = option_env!("PUBSTUDIO_RELEASE").unwrap_or("dev");
    ([("x-pubstudio-release", release)], "Endpoint is healthy")
}
