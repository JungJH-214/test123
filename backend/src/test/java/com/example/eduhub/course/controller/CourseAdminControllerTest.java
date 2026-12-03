package com.example.eduhub.course.controller;

import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.BDDMockito.given;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.springframework.security.test.web.servlet.request.SecurityMockMvcRequestPostProcessors.jwt;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.example.corp.common.autoconfigure.CorpCommonAutoConfiguration;
import com.example.corp.common.error.BizException;
import com.example.eduhub.auth.config.JsonSecurityErrorHandler;
import com.example.eduhub.auth.config.SecurityConfig;
import com.example.eduhub.course.domain.Course;
import com.example.eduhub.course.domain.CourseSession;
import com.example.eduhub.course.dto.CourseDetailResponse;
import com.example.eduhub.course.dto.SessionResponse;
import com.example.eduhub.course.exception.CourseErrorCode;
import com.example.eduhub.course.service.CourseCommandService;
import java.time.LocalDate;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.ImportAutoConfiguration;
import org.springframework.boot.test.autoconfigure.web.servlet.WebMvcTest;
import org.springframework.boot.test.mock.mockito.MockBean;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.RequestPostProcessor;

@Import({SecurityConfig.class, JsonSecurityErrorHandler.class})
@ImportAutoConfiguration(CorpCommonAutoConfiguration.class)
@WebMvcTest(CourseAdminController.class)
class CourseAdminControllerTest {

  private static final String COURSE_JSON =
      "{\"title\":\"Java 기초\",\"category\":\"개발\",\"description\":\"입문\"}";
  private static final String SESSION_JSON =
      "{\"startDate\":\"2026-12-01\",\"place\":\"본사 3층\",\"capacity\":20}";

  @Autowired private MockMvc mockMvc;
  @MockBean private CourseCommandService courseCommandService;

  // ---- 성공 ----

  @Test
  void createCourse_returns201() throws Exception {
    given(courseCommandService.createCourse(any()))
        .willReturn(CourseDetailResponse.of(Course.create("Java 기초", "개발", "입문"), List.of()));

    mockMvc
        .perform(json(post("/api/v1/admin/courses"), COURSE_JSON).with(admin()))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.data.title").value("Java 기초"))
        .andExpect(jsonPath("$.data.status").value("OPEN"));
  }

  @Test
  void updateCourse_returns200() throws Exception {
    given(courseCommandService.updateCourse(eq(1L), any()))
        .willReturn(CourseDetailResponse.of(Course.create("Java 기초", "개발", "입문"), List.of()));

    mockMvc
        .perform(json(put("/api/v1/admin/courses/1"), COURSE_JSON).with(admin()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.category").value("개발"));
  }

  @Test
  void closeCourse_returns200() throws Exception {
    Course course = Course.create("Java 기초", "개발", null);
    course.close();
    given(courseCommandService.closeCourse(1L))
        .willReturn(CourseDetailResponse.of(course, List.of()));

    mockMvc
        .perform(post("/api/v1/admin/courses/1/close").with(admin()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.status").value("CLOSED"));
  }

  @Test
  void createSession_returns201() throws Exception {
    given(courseCommandService.createSession(eq(1L), any())).willReturn(sessionResponse());

    mockMvc
        .perform(json(post("/api/v1/admin/courses/1/sessions"), SESSION_JSON).with(admin()))
        .andExpect(status().isCreated())
        .andExpect(jsonPath("$.data.startDate").value("2026-12-01"))
        .andExpect(jsonPath("$.data.capacity").value(20));
  }

  @Test
  void updateSession_returns200() throws Exception {
    given(courseCommandService.updateSession(eq(1L), eq(10L), any())).willReturn(sessionResponse());

    mockMvc
        .perform(json(put("/api/v1/admin/courses/1/sessions/10"), SESSION_JSON).with(admin()))
        .andExpect(status().isOk())
        .andExpect(jsonPath("$.data.place").value("본사 3층"));
  }

  @Test
  void closeSession_returns200() throws Exception {
    given(courseCommandService.closeSession(1L, 10L)).willReturn(sessionResponse());

    mockMvc
        .perform(post("/api/v1/admin/courses/1/sessions/10/close").with(admin()))
        .andExpect(status().isOk());
  }

  // ---- 401, 403 ----

  @Test
  void createCourse_noToken_returns401() throws Exception {
    mockMvc
        .perform(json(post("/api/v1/admin/courses"), COURSE_JSON))
        .andExpect(status().isUnauthorized())
        .andExpect(header().string("WWW-Authenticate", "Bearer"))
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(content().encoding("UTF-8"))
        .andExpect(jsonPath("$.error.code").value("UNAUTHORIZED"))
        .andExpect(jsonPath("$.error.message").value("인증이 필요합니다."));
    verifyNoInteractions(courseCommandService);
  }

  @Test
  void createCourse_employee_returns403() throws Exception {
    mockMvc
        .perform(
            json(post("/api/v1/admin/courses"), COURSE_JSON)
                .with(jwt().authorities(new SimpleGrantedAuthority("ROLE_EMPLOYEE"))))
        .andExpect(status().isForbidden())
        .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_JSON))
        .andExpect(content().encoding("UTF-8"))
        .andExpect(jsonPath("$.error.code").value("FORBIDDEN"))
        .andExpect(jsonPath("$.error.message").value("권한이 없습니다."));
    verifyNoInteractions(courseCommandService);
  }

  // ---- 400 ----

  @Test
  void createCourse_blankTitleAndCategory_returns400() throws Exception {
    mockMvc
        .perform(
            json(post("/api/v1/admin/courses"), "{\"title\":\" \",\"category\":\"\"}")
                .with(admin()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.error.message").value("요청 값이 올바르지 않습니다."));
    verifyNoInteractions(courseCommandService);
  }

  @Test
  void createCourse_titleTooLong_returns400() throws Exception {
    String longTitle = "a".repeat(201);
    mockMvc
        .perform(
            json(
                    post("/api/v1/admin/courses"),
                    "{\"title\":\"" + longTitle + "\",\"category\":\"개발\"}")
                .with(admin()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.message").value("요청 값이 올바르지 않습니다."));
  }

  @Test
  void createSession_zeroCapacity_returns400() throws Exception {
    mockMvc
        .perform(
            json(
                    post("/api/v1/admin/courses/1/sessions"),
                    "{\"startDate\":\"2026-12-01\",\"place\":\"본사\",\"capacity\":0}")
                .with(admin()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.code").value("VALIDATION_FAILED"))
        .andExpect(jsonPath("$.error.message").value("요청 값이 올바르지 않습니다."));
  }

  @Test
  void createSession_missingFields_returns400() throws Exception {
    mockMvc
        .perform(json(post("/api/v1/admin/courses/1/sessions"), "{}").with(admin()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.message").value("요청 값이 올바르지 않습니다."));
  }

  @Test
  void createSession_badDateFormat_returns400() throws Exception {
    mockMvc
        .perform(
            json(
                    post("/api/v1/admin/courses/1/sessions"),
                    "{\"startDate\":\"2026/12/01\",\"place\":\"본사\",\"capacity\":1}")
                .with(admin()))
        .andExpect(status().isBadRequest())
        .andExpect(jsonPath("$.error.code").value("INVALID_REQUEST"));
  }

  // ---- 404, 409 ----

  @Test
  void updateCourse_notFound_returns404() throws Exception {
    given(courseCommandService.updateCourse(eq(9L), any()))
        .willThrow(new BizException(CourseErrorCode.COURSE_NOT_FOUND));

    mockMvc
        .perform(json(put("/api/v1/admin/courses/9"), COURSE_JSON).with(admin()))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error.code").value("COURSE_NOT_FOUND"));
  }

  @Test
  void updateCourse_closed_returns409() throws Exception {
    given(courseCommandService.updateCourse(eq(1L), any()))
        .willThrow(new BizException(CourseErrorCode.COURSE_CLOSED));

    mockMvc
        .perform(json(put("/api/v1/admin/courses/1"), COURSE_JSON).with(admin()))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("COURSE_CLOSED"));
  }

  @Test
  void createSession_closedCourse_returns409() throws Exception {
    given(courseCommandService.createSession(eq(1L), any()))
        .willThrow(new BizException(CourseErrorCode.COURSE_CLOSED));

    mockMvc
        .perform(json(post("/api/v1/admin/courses/1/sessions"), SESSION_JSON).with(admin()))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("COURSE_CLOSED"));
  }

  @Test
  void updateSession_closed_returns409() throws Exception {
    given(courseCommandService.updateSession(eq(1L), eq(10L), any()))
        .willThrow(new BizException(CourseErrorCode.SESSION_CLOSED));

    mockMvc
        .perform(json(put("/api/v1/admin/courses/1/sessions/10"), SESSION_JSON).with(admin()))
        .andExpect(status().isConflict())
        .andExpect(jsonPath("$.error.code").value("SESSION_CLOSED"));
  }

  @Test
  void closeSession_notFound_returns404() throws Exception {
    given(courseCommandService.closeSession(1L, 99L))
        .willThrow(new BizException(CourseErrorCode.SESSION_NOT_FOUND));

    mockMvc
        .perform(post("/api/v1/admin/courses/1/sessions/99/close").with(admin()))
        .andExpect(status().isNotFound())
        .andExpect(jsonPath("$.error.code").value("SESSION_NOT_FOUND"));
  }

  private static RequestPostProcessor admin() {
    return jwt().authorities(new SimpleGrantedAuthority("ROLE_ADMIN"));
  }

  private static MockHttpServletRequestBuilder json(
      MockHttpServletRequestBuilder builder, String body) {
    return builder.contentType(MediaType.APPLICATION_JSON).content(body);
  }

  private static SessionResponse sessionResponse() {
    return SessionResponse.of(
        CourseSession.create(
            Course.create("Java 기초", "개발", null), LocalDate.of(2026, 12, 1), "본사 3층", 20),
        0L);
  }
}
