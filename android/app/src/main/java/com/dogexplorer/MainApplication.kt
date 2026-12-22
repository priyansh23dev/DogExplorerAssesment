package com.dogexplorer

import android.app.Application
import com.facebook.common.internal.Supplier
import com.facebook.imagepipeline.cache.MemoryCacheParams
import com.facebook.imagepipeline.core.DownsampleMode
import com.facebook.imagepipeline.core.ImagePipelineConfig
import com.facebook.react.shell.MainPackageConfig
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeApplicationEntryPoint.loadReactNative
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost

class MainApplication : Application(), ReactApplication {

  override val reactHost: ReactHost by lazy {
    getDefaultReactHost(
      context = applicationContext,
      packageList =
        PackageList(this, MainPackageConfig(imagePipelineConfig())).packages.apply {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // add(MyReactNativePackage())
        },
    )
  }

  /**
   * Limits how many decoded images stay in memory. The default lets the cache
   * grow to a quarter of the heap, which after scrolling through all 283
   * thumbnails kept every one of them decoded. The app only shows files from
   * its own disk cache, so a small in-memory cache costs a quick local decode
   * when scrolling back, not a download.
   */
  private fun imagePipelineConfig(): ImagePipelineConfig {
    val megabyte = 1024 * 1024
    val params =
        MemoryCacheParams(
            24 * megabyte, // decoded images in use or recently used
            256, // entries
            6 * megabyte, // images no longer on screen, kept for scrolling back
            64, // entries waiting for eviction
            4 * megabyte, // largest single image kept
        )
    return ImagePipelineConfig.newBuilder(this)
        .setBitmapMemoryCacheParamsSupplier(Supplier { params })
        .setDownsampleMode(DownsampleMode.AUTO)
        .build()
  }

  override fun onCreate() {
    super.onCreate()
    loadReactNative(this)
  }
}
