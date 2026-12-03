package com.example.eduhub.architecture;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.methods;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;

import com.example.corp.common.api.ApiResponse;
import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.web.bind.annotation.RestController;

@AnalyzeClasses(
    packages = "com.example.eduhub",
    importOptions = ImportOption.DoNotIncludeTests.class)
class CorpRulesTest {

  @ArchTest
  static final ArchRule controllers_return_api_response =
      methods()
          .that()
          .areDeclaredInClassesThat()
          .areAnnotatedWith(RestController.class)
          .and()
          .arePublic()
          .should()
          .haveRawReturnType(ApiResponse.class)
          .because("모든 API는 ApiResponse로 감싸 반환한다 (corp-common)");

  @ArchTest
  static final ArchRule no_raw_runtime_exception =
      noClasses()
          .that()
          .resideInAPackage("..eduhub..")
          .should()
          .callConstructor(RuntimeException.class, String.class)
          .because("업무 오류는 BizException(ErrorCode)를 쓴다");

  @ArchTest
  static final ArchRule controllers_do_not_use_repositories =
      noClasses()
          .that()
          .areAnnotatedWith(RestController.class)
          .should()
          .dependOnClassesThat()
          .haveSimpleNameEndingWith("Repository")
          .because("Controller → Service → Repository 계층 규칙");
}
