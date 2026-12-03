import type { CourseDetailResponse, CourseRequest, SessionRequest, SessionResponse } from '@eduhub/api-client';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Link,
  MenuItem,
  Paper,
  Stack,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  TextField,
  Typography,
} from '@mui/material';
import { FormEvent, useEffect, useRef, useState } from 'react';
import { Link as RouterLink, useNavigate, useParams } from 'react-router-dom';
import { CATEGORIES } from '../constants/categories';
import { useAdminCourse } from '../hooks/useAdminCourse';
import { useAdminCourseActions } from '../hooks/useAdminCourseActions';
import { ConfirmDialog } from './admin/ConfirmDialog';
import { SessionFormDialog } from './admin/SessionFormDialog';
import { STATUS_LABELS } from './admin/statusLabels';
import { courseEditPath, isValidId, rosterPath } from '../routes';

const EMPTY: CourseRequest = { title: '', category: '', description: '' };

type CourseErrors = Partial<Record<keyof CourseRequest, string>>;

/** 서버 검증(CourseRequest)과 같은 규칙으로 먼저 확인한다. */
export function validateCourse(form: CourseRequest): CourseErrors {
  const errors: CourseErrors = {};
  if (!form.title.trim()) errors.title = '필수 입력입니다';
  else if (form.title.length > 200) errors.title = '200자 이하로 입력하세요';
  if (!form.category.trim()) errors.category = '필수 입력입니다';
  else if (form.category.length > 50) errors.category = '50자 이하로 입력하세요';
  if ((form.description ?? '').length > 2000) errors.description = '2000자 이하로 입력하세요';
  return errors;
}

function trimmed(form: CourseRequest): CourseRequest {
  return { title: form.title.trim(), category: form.category, description: form.description?.trim() || undefined };
}

interface CourseFieldsProps {
  form: CourseRequest;
  errors: CourseErrors;
  disabled: boolean;
  onChange: (form: CourseRequest) => void;
}

function CourseFields({ form, errors, disabled, onChange }: CourseFieldsProps) {
  const categories: string[] = [...CATEGORIES];
  if (form.category && !categories.includes(form.category)) {
    categories.push(form.category);
  }
  return (
    <>
      <TextField
        label="과정명"
        required
        disabled={disabled}
        value={form.title}
        onChange={(e) => onChange({ ...form, title: e.target.value })}
        error={!!errors.title}
        helperText={errors.title}
        slotProps={{ htmlInput: { maxLength: 200 } }}
      />
      <TextField
        select
        label="분류"
        required
        disabled={disabled}
        value={form.category}
        onChange={(e) => onChange({ ...form, category: e.target.value })}
        error={!!errors.category}
        helperText={errors.category}
      >
        {categories.map((c) => (
          <MenuItem key={c} value={c}>
            {c}
          </MenuItem>
        ))}
      </TextField>
      <TextField
        label="설명"
        multiline
        minRows={3}
        disabled={disabled}
        value={form.description ?? ''}
        onChange={(e) => onChange({ ...form, description: e.target.value })}
        error={!!errors.description}
        helperText={errors.description}
        slotProps={{ htmlInput: { maxLength: 2000 } }}
      />
    </>
  );
}

/**
 * 과정 등록·수정 화면 (FR-03, 관리자).
 * - /admin/courses/new: 등록하면 수정 화면으로 이동
 * - /admin/courses/:courseId/edit: 과정 수정, 회차 목록·추가·수정·종료, 과정 종료, 회차별 명단 링크
 * 종료된 과정은 입력을 막는다. 서버 오류(409 등)는 서버 메시지를 그대로 보여 준다.
 */
export function CourseFormPage() {
  const { courseId } = useParams();
  if (courseId === undefined) {
    return <CourseCreateForm />;
  }
  const id = Number(courseId);
  if (!isValidId(id)) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info">과정을 찾을 수 없습니다.</Alert>
        <Link component={RouterLink} to="/admin">
          목록으로
        </Link>
      </Box>
    );
  }
  return <CourseEditForm courseId={id} />;
}

function CourseCreateForm() {
  const navigate = useNavigate();
  const { createCourse, pending } = useAdminCourseActions();
  const [form, setForm] = useState<CourseRequest>(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const errors = submitted ? validateCourse(form) : {};

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateCourse(form)).length > 0) {
      return;
    }
    setServerError(null);
    try {
      const created = await createCourse(trimmed(form));
      navigate(courseEditPath(created.id!), { replace: true });
    } catch (e) {
      setServerError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <Box sx={{ p: 3, maxWidth: 720 }}>
      <Link component={RouterLink} to="/admin">
        ← 과정 관리
      </Link>
      <Typography variant="h5" component="h1" sx={{ mt: 1, mb: 2 }}>
        과정 등록
      </Typography>
      <Stack component="form" spacing={2} onSubmit={handleSubmit} noValidate>
        {serverError && <Alert severity="error">{serverError}</Alert>}
        <CourseFields form={form} errors={errors} disabled={false} onChange={setForm} />
        <Box>
          <Button type="submit" variant="contained" disabled={pending}>
            등록
          </Button>
        </Box>
      </Stack>
    </Box>
  );
}

type SessionDialog = { mode: 'create' } | { mode: 'edit'; session: SessionResponse; initial: SessionRequest };
type Confirm = { kind: 'course' } | { kind: 'session'; session: SessionResponse };

function CourseEditForm({ courseId }: { courseId: number }) {
  const { data: course, loading, error, reload } = useAdminCourse(courseId);
  const actions = useAdminCourseActions();
  const [form, setForm] = useState<CourseRequest>(EMPTY);
  // 사용자가 고친 뒤 아직 저장하지 않았으면 true. 회차 추가·종료 뒤 다시 불러와도 입력을 덮지 않는다.
  const [dirty, setDirty] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [sessionDialog, setSessionDialog] = useState<SessionDialog | null>(null);
  const [confirm, setConfirm] = useState<Confirm | null>(null);

  // 저장에 성공했을 때의 과정 객체. 다시 불러온 새 객체가 오면 그 값으로 채운다(저장 직후 옛 값이 잠깐 보이지 않게).
  const savedFrom = useRef<CourseDetailResponse | null>(null);

  // 불러온 과정으로 입력값을 채운다. 저장하지 않은 입력이 있으면 그대로 둔다.
  useEffect(() => {
    if (!course) {
      return;
    }
    const reloadedAfterSave = savedFrom.current !== null && course !== savedFrom.current;
    if (!dirty || reloadedAfterSave) {
      setForm({ title: course.title ?? '', category: course.category ?? '', description: course.description ?? '' });
      savedFrom.current = null;
      setDirty(false);
    }
  }, [course, dirty]);

  const handleChange = (next: CourseRequest) => {
    setForm(next);
    setDirty(true);
  };

  if (loading && !course) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', py: 4 }}>
        <CircularProgress />
      </Box>
    );
  }
  if (!course) {
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="error">과정을 불러오지 못했습니다. ({error})</Alert>
        <Link component={RouterLink} to="/admin">
          목록으로
        </Link>
      </Box>
    );
  }

  const courseClosed = course.status === 'CLOSED';
  const sessions = course.sessions ?? [];
  const errors = submitted ? validateCourse(form) : {};

  /**
   * 요청을 보내고 결과를 알린다. 성공하면 다시 불러온다.
   * 실패해도 다시 불러올지는 고를 수 있다: 종료는 이미 다른 곳에서 바뀌었을 수 있어 다시 불러오고,
   * 저장은 입력한 내용이 덮이지 않게 다시 불러오지 않는다.
   */
  const run = async (action: () => Promise<unknown>, done: string, reloadOnFail: boolean) => {
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(done);
      reload();
      return true;
    } catch (e) {
      setActionError(e instanceof Error ? e.message : String(e));
      if (reloadOnFail) {
        reload();
      }
      return false;
    }
  };

  const handleSave = async (event: FormEvent) => {
    event.preventDefault();
    setSubmitted(true);
    if (Object.keys(validateCourse(form)).length > 0) {
      return;
    }
    if (await run(() => actions.updateCourse(courseId, trimmed(form)), '과정을 저장했습니다.', false)) {
      setSubmitted(false);
      savedFrom.current = course; // 다시 불러온 값이 오면 그 값으로 채운다
    }
  };

  // 회차 대화상자는 실패하면 throw해서 대화상자 안에 서버 메시지를 보여 준다.
  const handleSessionSubmit = async (request: SessionRequest) => {
    if (sessionDialog?.mode === 'edit') {
      await actions.updateSession(courseId, sessionDialog.session.id!, request);
      setNotice('회차를 수정했습니다.');
    } else {
      await actions.createSession(courseId, request);
      setNotice('회차를 추가했습니다.');
    }
    setSessionDialog(null);
    reload();
  };

  const handleConfirm = async () => {
    if (!confirm) return;
    const target = confirm;
    setConfirm(null);
    if (target.kind === 'course') {
      await run(() => actions.closeCourse(courseId), '과정을 종료했습니다.', true);
    } else {
      await run(() => actions.closeSession(courseId, target.session.id!), '회차를 종료했습니다.', true);
    }
  };

  return (
    <Box sx={{ p: 3 }}>
      <Link component={RouterLink} to="/admin">
        ← 과정 관리
      </Link>
      <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 1, mb: 2 }}>
        <Typography variant="h5" component="h1">
          과정 수정
        </Typography>
        <Chip
          size="small"
          label={STATUS_LABELS[course.status ?? ''] ?? course.status}
          color={courseClosed ? 'default' : 'success'}
        />
      </Stack>

      {courseClosed && (
        <Alert severity="info" sx={{ mb: 2 }}>
          종료된 과정입니다.
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2 }} onClose={() => setNotice(null)}>
          {notice}
        </Alert>
      )}
      {actionError && (
        <Alert severity="error" sx={{ mb: 2 }} onClose={() => setActionError(null)}>
          {actionError}
        </Alert>
      )}
      {error && (
        <Alert severity="warning" sx={{ mb: 2 }}>
          최신 정보를 불러오지 못했습니다. ({error})
        </Alert>
      )}

      <Stack component="form" spacing={2} onSubmit={handleSave} noValidate sx={{ maxWidth: 720 }}>
        <CourseFields form={form} errors={errors} disabled={courseClosed} onChange={handleChange} />
        <Stack direction="row" spacing={1}>
          <Button type="submit" variant="contained" disabled={courseClosed || actions.pending}>
            저장
          </Button>
          <Button
            variant="outlined"
            color="error"
            disabled={courseClosed || actions.pending}
            onClick={() => setConfirm({ kind: 'course' })}
          >
            과정 종료
          </Button>
        </Stack>
      </Stack>

      <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mt: 4, mb: 1 }}>
        <Typography variant="h6" component="h2">
          회차
        </Typography>
        <Button
          variant="contained"
          size="small"
          disabled={courseClosed}
          onClick={() => setSessionDialog({ mode: 'create' })}
        >
          회차 추가
        </Button>
      </Stack>
      <Paper>
        <TableContainer>
          <Table size="small" aria-label="회차 목록">
            <TableHead>
              <TableRow>
                <TableCell>시작일</TableCell>
                <TableCell>장소</TableCell>
                <TableCell align="right">남은 자리/정원</TableCell>
                <TableCell>상태</TableCell>
                <TableCell align="right">관리</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {sessions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} align="center">
                    등록된 회차가 없습니다.
                  </TableCell>
                </TableRow>
              ) : (
                sessions.map((session) => {
                  const sessionClosed = session.status === 'CLOSED';
                  return (
                    <TableRow key={session.id}>
                      <TableCell>{session.startDate}</TableCell>
                      <TableCell>{session.place}</TableCell>
                      <TableCell align="right">
                        {session.remainingSeats}/{session.capacity}
                      </TableCell>
                      <TableCell>{STATUS_LABELS[session.status ?? ''] ?? session.status}</TableCell>
                      <TableCell align="right">
                        <Link component={RouterLink} to={rosterPath(session.id!)} sx={{ mr: 1 }}>
                          명단
                        </Link>
                        <Button
                          size="small"
                          disabled={sessionClosed || courseClosed}
                          onClick={() =>
                            setSessionDialog({
                              mode: 'edit',
                              session,
                              initial: {
                                startDate: session.startDate ?? '',
                                place: session.place ?? '',
                                capacity: session.capacity ?? 1,
                              },
                            })
                          }
                        >
                          수정
                        </Button>
                        <Button
                          size="small"
                          color="error"
                          disabled={sessionClosed || courseClosed}
                          onClick={() => setConfirm({ kind: 'session', session })}
                        >
                          종료
                        </Button>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </TableContainer>
      </Paper>

      <SessionFormDialog
        open={sessionDialog !== null}
        initial={sessionDialog?.mode === 'edit' ? sessionDialog.initial : undefined}
        onClose={() => setSessionDialog(null)}
        onSubmit={handleSessionSubmit}
      />
      <ConfirmDialog
        open={confirm !== null}
        title={confirm?.kind === 'course' ? '과정 종료' : '회차 종료'}
        message={
          confirm?.kind === 'course'
            ? '과정을 종료하면 모든 회차도 함께 종료되고 되돌릴 수 없습니다. 종료할까요?'
            : `${confirm?.kind === 'session' ? confirm.session.startDate : ''} 회차를 종료할까요? 되돌릴 수 없습니다.`
        }
        confirmLabel="종료"
        disabled={actions.pending}
        onCancel={() => setConfirm(null)}
        onConfirm={() => void handleConfirm()}
      />
    </Box>
  );
}

export default CourseFormPage;
