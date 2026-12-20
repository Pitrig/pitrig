include("${CMAKE_CURRENT_LIST_DIR}/apply_patch_stack.cmake")

idf_build_get_property(_pitrig_usj_idf_path IDF_PATH)
set(_pitrig_usj_dir "${CMAKE_CURRENT_BINARY_DIR}/patched_driver")
set(pitrig_usb_serial_jtag_source "${_pitrig_usj_dir}/src/usb_serial_jtag.c")
file(MAKE_DIRECTORY "${_pitrig_usj_dir}/src")
file(COPY_FILE "${_pitrig_usj_idf_path}/components/esp_driver_usb_serial_jtag/src/usb_serial_jtag.c"
     "${pitrig_usb_serial_jtag_source}" ONLY_IF_DIFFERENT)

pitrig_apply_patch_stack("ESP-IDF 6.0.2 USB-Serial-JTAG driver" "${_pitrig_usj_dir}"
    DIRECTORY "${_pitrig_usj_dir}"
    "${CMAKE_CURRENT_LIST_DIR}/../patches/esp-idf-6.0.2-usb-serial-jtag-rx-backpressure.patch")

unset(_pitrig_usj_idf_path)
unset(_pitrig_usj_dir)
