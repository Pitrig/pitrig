idf_component_register(SRCS "src/keys.cpp"
                       INCLUDE_DIRS "include"
                       PRIV_REQUIRES esp_timer input_driver)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
