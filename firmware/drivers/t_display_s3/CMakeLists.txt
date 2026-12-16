idf_component_register(SRCS "src/display_driver.cpp" "src/frame_presenter.cpp"
                            "src/input_driver.cpp" "src/panel_scan.cpp"
                       INCLUDE_DIRS "include"
                       REQUIRES display_driver input_driver
                       PRIV_REQUIRES esp_driver_dma esp_driver_gpio esp_lcd esp_mm esp_timer)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
