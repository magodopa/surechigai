# JNA は JNI からクラスとフィールドを名前で探す。UniFFI の生成コードは JNA 経由で呼ばれる
-dontwarn java.awt.*
-keep class com.sun.jna.* { *; }
-keepclassmembers class * extends com.sun.jna.* { public *; }
-keep class uniffi.** { *; }
