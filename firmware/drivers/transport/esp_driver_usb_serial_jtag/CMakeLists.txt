idf_build_get_property(target IDF_TARGET)
idf_build_get_property(idf_path IDF_PATH)
set(idf_driver "${idf_path}/components/esp_driver_usb_serial_jtag")
set(driver_source "${idf_driver}/src/usb_serial_jtag.c")

if(NOT CMAKE_BUILD_EARLY_EXPANSION)
    set(idf_version "${IDF_VERSION_MAJOR}.${IDF_VERSION_MINOR}.${IDF_VERSION_PATCH}")
    if(NOT idf_version STREQUAL "6.0.2")
        message(FATAL_ERROR
            "drivers/transport/esp_driver_usb_serial_jtag builds ESP-IDF 6.0.2's driver, not ${idf_version}. "
            "Compare it with this ESP-IDF's component and review its patch under firmware/patches.")
    endif()
endif()

if(CONFIG_PITRIG_USB_SERIAL_JTAG_FALLBACK AND NOT CMAKE_BUILD_EARLY_EXPANSION)
    include("${CMAKE_CURRENT_LIST_DIR}/../../../cmake/apply_usb_serial_jtag_patch.cmake")
    set(driver_source "${pitrig_usb_serial_jtag_source}")
endif()

set(srcs)
if(CONFIG_SOC_USB_SERIAL_JTAG_SUPPORTED)
    list(APPEND srcs "${driver_source}" "${idf_driver}/src/usb_serial_jtag_connection_monitor.c")
endif()

idf_component_register(SRCS ${srcs}
                       INCLUDE_DIRS "${idf_driver}/include" "include"
                       PRIV_REQUIRES esp_driver_gpio esp_ringbuf esp_pm esp_timer esp_hal_usb
                       LDFRAGMENTS "${idf_driver}/linker.lf")

if(CONFIG_VFS_SUPPORT_IO AND CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG_ENABLED)
    target_link_libraries(${COMPONENT_LIB} PUBLIC idf::vfs)
    target_sources(${COMPONENT_LIB} PRIVATE "${idf_driver}/src/usb_serial_jtag_vfs.c")
    target_link_libraries(${COMPONENT_LIB} INTERFACE "-u usb_serial_jtag_vfs_include_dev_init")
endif()

if(CONFIG_USJ_NO_AUTO_LS_ON_CONNECTION OR CONFIG_ESP_CONSOLE_USB_SERIAL_JTAG_ENABLED)
    target_link_libraries(${COMPONENT_LIB} INTERFACE "-u usb_serial_jtag_connection_monitor_include")
endif()
