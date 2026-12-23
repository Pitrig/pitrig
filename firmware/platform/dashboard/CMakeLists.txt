set(component_sources
    "frame/src/widget_collection.cpp"
    "frame/src/frame_caption.cpp"
    "frame/src/frame_geometry.cpp"
    "frame/src/frame_painter.cpp"
    "frame/src/widget_frame.cpp"
    "fonts/src/dashboard_fonts.cpp"
    "images/src/dashboard_images.cpp"
    "fonts/src/font_glyph_allocator.cpp"
    "layout/src/dashboard_layout.cpp"
    "value_text/src/value_text.cpp"
    "memory/src/lvgl_heap.cpp"
    "navigation/src/screen_navigation.cpp"
    "slots/src/widget_slots.cpp"
    "slots/src/widget_slots_commands.cpp"
    "utilities/boot_splash/src/splash_glow.cpp"
    "utilities/boot_splash/src/boot_splash.cpp"
    "utilities/overlay_parts/src/overlay_parts.cpp"
    "utilities/panel_check/src/panel_check.cpp"
    "utilities/render_trigger/src/render_trigger.cpp"
    "utilities/update_notice/src/notice_layout.cpp"
    "utilities/update_notice/src/update_notice.cpp"
    "widgets/arc/src/arc_gradient.cpp"
    "widgets/arc/src/arc_needle.cpp"
    "widgets/arc/src/arc_widget.cpp"
    "widgets/bar/src/bar_fill.cpp"
    "widgets/bar/src/bar_widget.cpp"
    "widgets/graph/src/graph_binding.cpp"
    "widgets/graph/src/graph_draw.cpp"
    "widgets/graph/src/graph_plot.cpp"
    "widgets/graph/src/graph_raster.cpp"
    "widgets/graph/src/graph_sampling.cpp"
    "widgets/graph/src/graph_widget.cpp"
    "widgets/image/src/image_widget.cpp"
    "widgets/indicator/src/indicator_geometry.cpp"
    "widgets/indicator/src/indicator_widget.cpp"
    "widgets/shape/src/shape_widget.cpp"
    "widgets/slot/src/slot_widget.cpp"
    "widgets/text/src/text_drawing.cpp"
    "widgets/text/src/text_widget.cpp"
    "widgets/text/src/widget_binding.cpp"
    "widgets/track_map/src/track_map_cars.cpp"
    "widgets/track_map/src/track_map_outline.cpp"
    "widgets/track_map/src/track_map_placement.cpp"
    "widgets/track_map/src/track_map_projection.cpp"
    "widgets/track_map/src/track_map_raster.cpp"
    "widgets/track_map/src/track_map_widget.cpp"
    "widgets/table/src/table_drawing.cpp"
    "widgets/table/src/table_widget.cpp"
    "src/widget_descriptor.cpp")
set(component_include_dirs
    "include"
    "frame/include"
    "fonts/include"
    "images/include"
    "navigation/include"
    "slots/include"
    "value_text/include"
    "utilities/boot_splash/include"
    "utilities/overlay_parts/include"
    "utilities/panel_check/include"
    "utilities/render_trigger/include"
    "utilities/update_notice/include"
    "widgets/arc/include"
    "widgets/bar/include"
    "widgets/graph/include"
    "widgets/image/include"
    "widgets/indicator/include"
    "widgets/shape/include"
    "widgets/slot/include"
    "widgets/text/include"
    "widgets/track_map/include"
    "widgets/table/include")

set(embedded_assets
    "assets/boot_splash/logo_480x480.rgb565"
    "assets/boot_splash/logo_320x170.rgb565"
    "assets/oxanium/oxanium_bold.ttf")
if(CONFIG_IDF_TARGET_ESP32P4)
    list(APPEND embedded_assets "assets/update_notice/logo_120x120.rgb565")
endif()

set(lvgl_ldfragments "")
if(CONFIG_IDF_TARGET_ESP32S3)
    set(lvgl_ldfragments "lvgl_hot.lf")
endif()

idf_component_register(
    SRCS ${component_sources}
    INCLUDE_DIRS ${component_include_dirs}
    PRIV_INCLUDE_DIRS "layout/include"
    EMBED_FILES ${embedded_assets}
    LDFRAGMENTS ${lvgl_ldfragments}
    REQUIRES configuration_contract font_assets font_contract image_assets
             image_contract lvgl__lvgl telemetry track_map value_conditions
    PRIV_REQUIRES display display_color esp_lvgl_port esp_rom esp_system esp_timer heap logger
                  number_transform performance pitrig_config text_writer
                  time_transform value_smoothing)

foreach(symbol lv_mem_init lv_mem_deinit lv_mem_add_pool lv_mem_remove_pool
               lv_malloc_core lv_realloc_core lv_free_core lv_mem_monitor_core
               lv_mem_test_core)
    set_property(TARGET ${COMPONENT_LIB} APPEND PROPERTY
                 INTERFACE_LINK_LIBRARIES "-u ${symbol}")
endforeach()

target_compile_options(${COMPONENT_LIB} PRIVATE $<$<COMPILE_LANGUAGE:CXX>:-std=c++20>)

if(CONFIG_COMPILER_OPTIMIZATION_SIZE)
    set_source_files_properties("widgets/graph/src/graph_raster.cpp"
        PROPERTIES COMPILE_OPTIONS "-O2")
endif()
