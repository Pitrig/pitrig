idf_component_register(SRCS "src/telemetry_provider.cpp"
                            "src/telemetry_derived.cpp"
                            "src/telemetry_registry.cpp"
                            "src/telemetry_state.cpp"
                       INCLUDE_DIRS "include"
                       REQUIRES configuration_contract event_bus pitrig_config static_mutex
                       PRIV_REQUIRES esp_timer)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
