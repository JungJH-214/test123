package com.example.eduhub.enrollment.event;

/** 신청이 확정된 이유 (FR-09). */
public enum ConfirmReason {
  /** 신청 즉시 확정되었다 (FR-04). */
  APPLIED,
  /** 대기에서 승급해 확정되었다 (FR-05, FR-06). */
  PROMOTED
}
