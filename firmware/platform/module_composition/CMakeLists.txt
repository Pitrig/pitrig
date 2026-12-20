idf_component_register(
  SRCS "src/module_composition.cpp"
  INCLUDE_DIRS "include"
  REQUIRES configuration_contract controls event_bus lap_timer led_driver
           module_manager rgb_leds
           telemetry
  PRIV_REQUIRES logger pitrig_config)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
