idf_component_register(
  SRCS "src/asset_control.cpp"
       "src/asset_control_worker.cpp"
       "src/asset_replies.cpp"
       "src/asset_worker.cpp"
  INCLUDE_DIRS "include"
  PRIV_INCLUDE_DIRS "src"
  REQUIRES binary_session freertos transport
  PRIV_REQUIRES binary control_protocol performance pitrig_config)

target_compile_options(${COMPONENT_LIB} PRIVATE -std=c++20)
