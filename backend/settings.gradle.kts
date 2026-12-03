rootProject.name = "eduhub"

// 사내 공통 모듈: Maven 저장소 대신 같은 저장소의 소스를 함께 빌드 (Gradle composite build)
// dependencies의 com.example.corp:corp-common 을 이 빌드의 결과로 자동 대체한다
includeBuild("../libs/corp-common")
