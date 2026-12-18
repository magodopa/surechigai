import org.jetbrains.kotlin.gradle.dsl.JvmTarget

plugins {
    id("com.android.library")
    id("org.jetbrains.kotlin.android")
}

// UniFFI の Kotlin バインディングはコミットせず、ビルドのたびに core から作る。
// パソコン向けの cdylib を作って読ませるので、Android 用の .so を先にビルドしなくてよい
val coreDir = file("../../core")
val hostLib = coreDir.resolve(
    "target/debug/" + when {
        System.getProperty("os.name").startsWith("Windows") -> "surechigai_core.dll"
        System.getProperty("os.name").startsWith("Mac") -> "libsurechigai_core.dylib"
        else -> "libsurechigai_core.so"
    }
)
val uniffiOut = layout.buildDirectory.dir("generated/uniffi").get().asFile

val buildCoreHostLib = tasks.register<Exec>("buildCoreHostLib") {
    workingDir = coreDir
    commandLine("cargo", "rustc", "--lib", "--crate-type", "cdylib")
}

val generateUniffiBindings = tasks.register<Exec>("generateUniffiBindings") {
    dependsOn(buildCoreHostLib)
    workingDir = coreDir
    commandLine(
        "cargo", "run", "--bin", "uniffi-bindgen", "--", "generate",
        "--library", hostLib.path, "--language", "kotlin", "--no-format",
        "--out-dir", uniffiOut.path,
    )
}

tasks.named("preBuild") { dependsOn(generateUniffiBindings) }

android {
    namespace = "dev.surechigai.ble"
    compileSdk = 37
    defaultConfig {
        minSdk = 31
        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
        consumerProguardFiles("consumer-rules.pro")
    }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_1_8
        targetCompatibility = JavaVersion.VERSION_1_8
    }
    lint {
        lintConfig = file("lint.xml")
    }
    sourceSets.getByName("main").java.srcDir(uniffiOut)  // preBuild がバインディングを作るのを待つ
}

kotlin {
    compilerOptions {
        jvmTarget = JvmTarget.JVM_1_8
    }
}

dependencies {
    implementation("net.java.dev.jna:jna:5.17.0@aar")
    androidTestImplementation("androidx.test.ext:junit:1.1.4")
    androidTestImplementation("androidx.test:runner:1.5.2")
}
