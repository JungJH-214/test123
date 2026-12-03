plugins {
    `java-library`
}

group = "com.example.corp"
version = "1.0.0"

java {
    toolchain {
        languageVersion = JavaLanguageVersion.of(11)
    }
}

repositories {
    mavenCentral()
}

dependencies {
    // 쓰는 쪽(Spring Boot 2.7 앱)이 같은 라이브러리를 이미 가지고 있으므로 compileOnly로 둔다
    compileOnly(platform("org.springframework.boot:spring-boot-dependencies:2.7.18"))
    compileOnly("org.springframework.boot:spring-boot-autoconfigure")
    compileOnly("org.springframework:spring-webmvc")
    compileOnly("org.springframework.security:spring-security-oauth2-jose")
    compileOnly("org.springframework.security:spring-security-oauth2-resource-server")

    testImplementation(platform("org.springframework.boot:spring-boot-dependencies:2.7.18"))
    testImplementation("org.springframework.boot:spring-boot-starter-test")
    testImplementation("org.springframework:spring-webmvc")
    testImplementation("org.springframework.security:spring-security-oauth2-jose")
    testImplementation("org.springframework.security:spring-security-oauth2-resource-server")
    testRuntimeOnly("org.junit.platform:junit-platform-launcher")
}

tasks.withType<JavaCompile> {
    options.encoding = "UTF-8"
}

tasks.withType<Test> {
    useJUnitPlatform()
}
