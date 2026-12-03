package com.example.corp.common.autoconfigure;

import com.example.corp.common.auth.CurrentUserArgumentResolver;
import com.example.corp.common.error.BizExceptionHandler;
import java.util.List;
import org.springframework.boot.autoconfigure.AutoConfiguration;
import org.springframework.boot.autoconfigure.condition.ConditionalOnWebApplication;
import org.springframework.context.annotation.Bean;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/** corp-common을 의존성에 넣기만 하면 BizException 처리와 CurrentUser 파라미터가 켜진다. */
@AutoConfiguration
@ConditionalOnWebApplication(type = ConditionalOnWebApplication.Type.SERVLET)
public class CorpCommonAutoConfiguration implements WebMvcConfigurer {

  @Bean
  public BizExceptionHandler corpBizExceptionHandler() {
    return new BizExceptionHandler();
  }

  @Override
  public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
    resolvers.add(new CurrentUserArgumentResolver());
  }
}
