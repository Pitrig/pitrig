cmake_minimum_required(VERSION 3.20)
project(configuration_reader LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)
set(FIRMWARE "${CMAKE_CURRENT_LIST_DIR}/../.." CACHE PATH "Firmware tree whose reader is built")
set(CJSON "${FIRMWARE}/managed_components/espressif__cjson/cJSON" CACHE PATH "cJSON sources")

file(STRINGS "${FIRMWARE}/sdkconfig.defaults" settings REGEX "^CONFIG_[A-Z0-9_]+=")
set(sdkconfig "#pragma once\n")
foreach(setting IN LISTS settings)
    string(REGEX MATCH "^(CONFIG_[A-Z0-9_]+)=(.*)$" matched "${setting}")
    set(value "${CMAKE_MATCH_2}")
    if(value STREQUAL "y")
        set(value 1)
    endif()
    set(${CMAKE_MATCH_1} "${value}")
    string(APPEND sdkconfig "#define ${CMAKE_MATCH_1} ${value}\n")
endforeach()
file(CONFIGURE OUTPUT "${CMAKE_BINARY_DIR}/sdkconfig/sdkconfig.h" CONTENT "${sdkconfig}" @ONLY)

add_library(cjson STATIC "${CJSON}/cJSON.c")
target_include_directories(cjson PUBLIC "${CJSON}")
target_compile_definitions(cjson PUBLIC CJSON_NESTING_LIMIT=${CONFIG_CJSON_NESTING_LIMIT})

file(GLOB_RECURSE reader_sources CONFIGURE_DEPENDS "${FIRMWARE}/services/configuration/src/*.cpp")
file(GLOB headers LIST_DIRECTORIES true "${FIRMWARE}/services/*/include"
     "${FIRMWARE}/utils/*/include" "${FIRMWARE}/utils/*/*/include")
add_library(configuration STATIC ${reader_sources})
target_include_directories(configuration PUBLIC ${headers} "${FIRMWARE}/services/configuration/src"
                           host "${CMAKE_BINARY_DIR}/sdkconfig")
target_link_libraries(configuration PUBLIC cjson)

add_executable(read_configuration read_configuration.cpp host/heap_caps.cpp)
target_link_libraries(read_configuration PRIVATE configuration)
