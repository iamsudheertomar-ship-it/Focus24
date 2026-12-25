# Focus Guardian ProGuard / R8 Rules
-keepattributes *Annotation*
-keep class androidx.room.** { *; }
-keep class com.focusguardian.app.data.db.** { *; }
-dontwarn okhttp3.**
