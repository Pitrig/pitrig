idf_component_register(SRCS "src/color_profile.cpp" "src/display_driver.cpp"
                            "src/input_driver.cpp" "src/panel.c"
                            "src/panel_variants.c"
                       INCLUDE_DIRS "include"
                       PRIV_INCLUDE_DIRS "src"
                       REQUIRES display_driver input_driver pitrig_config
                       PRIV_REQUIRES esp_driver_gpio esp_lcd esp_lcd_jd9165
                                     esp_system gt911)

target_compile_options(${COMPONENT_LIB} PRIVATE
                       $<$<COMPILE_LANGUAGE:CXX>:-std=c++20>)
