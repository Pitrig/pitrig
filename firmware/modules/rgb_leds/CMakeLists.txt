idf_component_register(SRCS "src/rgb_leds.cpp" "src/rgb_frames.cpp" "src/rgb_gates.cpp" "src/rgb_task.cpp"
                            "src/led_device.cpp" "src/led_gate.cpp"
                            "src/led_matrix_paint.cpp" "src/led_paint.cpp"
                            "src/led_rainbow.cpp"
                            "src/led_surface.cpp"
                       INCLUDE_DIRS "include"
                       PRIV_INCLUDE_DIRS "src"
                       REQUIRES configuration_contract event_bus led telemetry value_conditions
                       PRIV_REQUIRES esp_timer esp_system heap logger number_transform
                                     performance pitrig_config text_writer)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
