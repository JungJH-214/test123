/**
 * 알림 도메인 (FR-09). 처음에는 DB·로그 기록만 한다. 리스너는 전용 스레드 풀에서 비동기로 실행한다(설계 Q7). 의존 방향: notification →
 * enrollment(이벤트 {@code enrollment.event}만), notification → common. enrollment는 notification을 모른다.
 */
package com.example.eduhub.notification;
