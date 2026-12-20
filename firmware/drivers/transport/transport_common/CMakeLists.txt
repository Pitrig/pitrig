idf_component_register(SRCS "src/read_task.cpp"
                       INCLUDE_DIRS "include"
                       REQUIRES esp_system freertos instrumentation transport
                       PRIV_REQUIRES log performance pitrig_config)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
