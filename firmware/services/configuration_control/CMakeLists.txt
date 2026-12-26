idf_component_register(
    SRCS "src/configuration_control.cpp"
         "src/configuration_control_commands.cpp"
         "src/configuration_control_documents.cpp"
         "src/configuration_control_diagnostics.cpp"
         "src/configuration_control_info.cpp"
         "src/configuration_control_offer.cpp"
         "src/configuration_control_panel.cpp"
         "src/configuration_control_rotation.cpp"
    INCLUDE_DIRS "include"
    REQUIRES configuration freertos transport
    PRIV_REQUIRES boot_guard control_protocol diagnostics_command esp_app_format logger
                  performance pitrig_config)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
