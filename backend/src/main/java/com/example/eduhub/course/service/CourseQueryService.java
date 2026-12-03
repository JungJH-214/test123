package com.example.eduhub.course.service;

import static com.example.eduhub.course.repository.CourseSpecifications.categoryEquals;
import static com.example.eduhub.course.repository.CourseSpecifications.titleContains;

import com.example.corp.common.error.BizException;
import com.example.eduhub.common.dto.PageResponse;
import com.example.eduhub.course.domain.Course;
import com.example.eduhub.course.domain.CourseSession;
import com.example.eduhub.course.dto.CourseDetailResponse;
import com.example.eduhub.course.dto.CourseSummaryResponse;
import com.example.eduhub.course.dto.SessionResponse;
import com.example.eduhub.course.exception.CourseErrorCode;
import com.example.eduhub.course.repository.CourseRepository;
import com.example.eduhub.course.repository.CourseSessionRepository;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** 과정 조회 (FR-01, FR-02). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class CourseQueryService {

  private final CourseRepository courseRepository;
  private final CourseSessionRepository courseSessionRepository;
  private final SessionSeatCounter sessionSeatCounter;

  public PageResponse<CourseSummaryResponse> search(
      String keyword, String category, Pageable pageable) {
    Specification<Course> spec =
        Specification.where(titleContains(keyword)).and(categoryEquals(category));
    return PageResponse.from(
        courseRepository.findAll(spec, pageable).map(CourseSummaryResponse::from));
  }

  public CourseDetailResponse getDetail(Long courseId) {
    Course course =
        courseRepository
            .findById(courseId)
            .orElseThrow(() -> new BizException(CourseErrorCode.COURSE_NOT_FOUND));
    List<CourseSession> sessions =
        courseSessionRepository.findByCourseIdOrderByStartDateAsc(courseId);
    Map<Long, Long> seatsTaken =
        sessionSeatCounter.countSeatsTaken(
            sessions.stream().map(CourseSession::getId).collect(Collectors.toList()));
    List<SessionResponse> responses =
        sessions.stream()
            .map(s -> SessionResponse.of(s, seatsTaken.getOrDefault(s.getId(), 0L)))
            .collect(Collectors.toList());
    return CourseDetailResponse.of(course, responses);
  }
}
