cmake_minimum_required(VERSION 3.20)
project(dashboard_composition LANGUAGES C CXX)

set(CMAKE_C_STANDARD 11)
set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(FIRMWARE "${CMAKE_CURRENT_LIST_DIR}/../.." CACHE PATH "Firmware tree whose dashboard is built")
set(CJSON "${FIRMWARE}/managed_components/espressif__cjson/cJSON" CACHE PATH "cJSON sources")
set(TARGET "esp32s3" CACHE STRING "Chip whose sdkconfig defaults apply")
set(DEFAULTS "sdkconfig.defaults;sdkconfig.defaults.t-display-s3" CACHE STRING
    "SDKCONFIG_DEFAULTS of the board's firmware build")

set(LVGL "${FIRMWARE}/managed_components/lvgl__lvgl")
include("${FIRMWARE}/cmake/apply_patch_stack.cmake")
pitrig_apply_patch_stack("LVGL 9.6.0 software renderer" "${LVGL}"
                         "${FIRMWARE}/patches/lvgl-9.6.0-sw-round-shapes.patch")
include("${CMAKE_CURRENT_LIST_DIR}/board_settings.cmake")
include("${CMAKE_CURRENT_LIST_DIR}/components.cmake")
find_package(Threads REQUIRED)

add_library(host_platform INTERFACE)
target_include_directories(host_platform INTERFACE "${CMAKE_CURRENT_LIST_DIR}/host/include"
                           "${GENERATED}")

file(GLOB_RECURSE lvgl_sources "${LVGL}/src/*.c")
add_library(host_lvgl STATIC ${lvgl_sources})
target_include_directories(host_lvgl PUBLIC "${LVGL}" "${GENERATED}"
                           "${CMAKE_CURRENT_LIST_DIR}/host/include")
target_compile_definitions(host_lvgl PUBLIC "LV_CONF_PATH=\"${GENERATED}/lv_conf.h\""
                           LV_KCONFIG_IGNORE)
set_source_files_properties("${LVGL}/src/libs/lodepng/lodepng.c" PROPERTIES COMPILE_DEFINITIONS
                            LV_USE_LODEPNG=1)
set_source_files_properties("${CMAKE_CURRENT_LIST_DIR}/host/src/tinfl.cpp" PROPERTIES
                            COMPILE_DEFINITIONS "LV_USE_LODEPNG=1;LODEPNG_NO_COMPILE_CPP")

add_library(host_cjson STATIC "${CJSON}/cJSON.c")
target_include_directories(host_cjson PUBLIC "${CJSON}")
target_compile_definitions(host_cjson PUBLIC CJSON_NESTING_LIMIT=${CONFIG_CJSON_NESTING_LIMIT})

add_library(host_esp_lvgl_port INTERFACE)
target_link_libraries(host_esp_lvgl_port INTERFACE host_platform host_lvgl)

add_library(host_display INTERFACE)
target_include_directories(host_display INTERFACE "${FIRMWARE}/components/display/include")
target_link_libraries(host_display INTERFACE host_platform host_lvgl component_interfaces)

pitrig_components(dashboard_composition simhub configuration)
pitrig_forced_symbols(component_dashboard)

if(NOT APPLE)
    string(CONCAT CMAKE_CXX_LINK_EXECUTABLE
           "<CMAKE_CXX_COMPILER> <FLAGS> <CMAKE_CXX_LINK_FLAGS> <LINK_FLAGS> <OBJECTS> -o <TARGET> "
           "-Wl,--start-group <LINK_LIBRARIES> -Wl,--end-group")
endif()

file(GLOB host_sources "${CMAKE_CURRENT_LIST_DIR}/host/src/*.cpp")
file(GLOB harness_sources "${CMAKE_CURRENT_LIST_DIR}/src/*.cpp")
add_executable(compose_dashboard ${harness_sources} ${host_sources})
target_include_directories(compose_dashboard PRIVATE "${CMAKE_CURRENT_LIST_DIR}/../configuration_reader")
target_link_libraries(compose_dashboard PRIVATE component_dashboard_composition component_simhub
                      component_configuration component_font_assets component_image_assets
                      component_telemetry component_event_bus component_track_map
                      component_value_smoothing component_module_composition component_transport
                      component_controls component_asset_storage component_keys host_display
                      host_esp_lvgl_port Threads::Threads)
