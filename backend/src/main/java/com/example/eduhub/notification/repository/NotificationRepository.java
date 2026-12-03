package com.example.eduhub.notification.repository;

import com.example.eduhub.notification.domain.Notification;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface NotificationRepository extends JpaRepository<Notification, Long> {

  List<Notification> findByEmployeeId(Long employeeId);
}
