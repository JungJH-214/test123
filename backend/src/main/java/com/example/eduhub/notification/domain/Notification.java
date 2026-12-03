package com.example.eduhub.notification.domain;

import java.time.LocalDateTime;
import javax.persistence.Column;
import javax.persistence.Entity;
import javax.persistence.EnumType;
import javax.persistence.Enumerated;
import javax.persistence.GeneratedValue;
import javax.persistence.GenerationType;
import javax.persistence.Id;
import javax.persistence.Table;
import lombok.AccessLevel;
import lombok.Getter;
import lombok.NoArgsConstructor;

/** 알림 기록 (FR-09). */
@Entity
@Table(name = "notification")
@Getter
@NoArgsConstructor(access = AccessLevel.PROTECTED)
public class Notification {

  @Id
  @GeneratedValue(strategy = GenerationType.IDENTITY)
  private Long id;

  @Column(name = "employee_id", nullable = false)
  private Long employeeId;

  @Enumerated(EnumType.STRING)
  @Column(nullable = false, length = 30)
  private NotificationType type;

  @Column(nullable = false, length = 200)
  private String message;

  @Column(name = "created_at", nullable = false)
  private LocalDateTime createdAt;

  private Notification(Long employeeId, NotificationType type, String message) {
    this.employeeId = employeeId;
    this.type = type;
    this.message = message;
    this.createdAt = LocalDateTime.now();
  }

  public static Notification create(Long employeeId, NotificationType type, String message) {
    return new Notification(employeeId, type, message);
  }
}
