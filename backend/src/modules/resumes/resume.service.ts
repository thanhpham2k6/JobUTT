import { Types } from 'mongoose';
import { IResumeEducation, IResumeExperience, ResumeModel } from '../../models/resume.model';
import { AuthUser } from '../../types/express';
import { AppError } from '../../utils/app-error';
import { normalizeVietnamese } from '../../utils/normalize';
import { buildPaginationMeta } from '../../utils/pagination';
import {
  CreateResumeInput,
  ListMyResumesQuery,
  UpdateResumeInput,
} from './resume.schema';

function buildResumeSearchNormalized(params: {
  title: string;
  summary: string;
  skills: string[];
  experiences: IResumeExperience[];
  educations: IResumeEducation[];
}): string {
  const parts = [
    params.title,
    params.summary,
    ...params.skills,
    ...params.experiences.flatMap((e) => [e.company, e.position]),
    ...params.educations.flatMap((e) => [e.school, e.major]),
  ];
  return normalizeVietnamese(parts.filter(Boolean).join(' '));
}

export async function createResume(input: CreateResumeInput, requester: AuthUser) {
  const candidateObjectId = new Types.ObjectId(requester.id);

  if (input.is_default) {
    await ResumeModel.updateMany(
      { candidate_id: candidateObjectId, is_default: true },
      { $set: { is_default: false } }
    );
  }

  const searchNormalized = buildResumeSearchNormalized({
    title: input.title,
    summary: input.summary,
    skills: input.skills,
    experiences: input.experiences,
    educations: input.educations,
  });

  const created = await ResumeModel.create({
    candidate_id: candidateObjectId,
    title: input.title,
    summary: input.summary,
    search_normalized: searchNormalized,
    skills: input.skills,
    experiences: input.experiences,
    educations: input.educations,
    is_default: input.is_default,
  });

  return created;
}

export async function listMyResumes(query: ListMyResumesQuery, requester: AuthUser) {
  const filter = { candidate_id: new Types.ObjectId(requester.id) };
  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    ResumeModel.find(filter)
      .sort({ is_default: -1, updated_at: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    ResumeModel.countDocuments(filter),
  ]);

  return {
    items,
    pagination: buildPaginationMeta(total, query.page, query.limit),
  };
}

export async function getResumeById(resumeId: string, requester: AuthUser) {
  const resume = await ResumeModel.findById(resumeId).lean();
  if (!resume) {
    throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
  }

  if (
    requester.role !== 'ADMIN' &&
    resume.candidate_id.toString() !== requester.id
  ) {
    throw new AppError(
      'Bạn không có quyền xem hồ sơ CV của ứng viên khác',
      403,
      'FORBIDDEN'
    );
  }

  return resume;
}

export async function updateResume(
  resumeId: string,
  input: UpdateResumeInput,
  requester: AuthUser
) {
  const resume = await ResumeModel.findById(resumeId);
  if (!resume) {
    throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
  }

  if (resume.candidate_id.toString() !== requester.id) {
    throw new AppError(
      'Bạn không có quyền chỉnh sửa hồ sơ CV của ứng viên khác',
      403,
      'FORBIDDEN'
    );
  }

  if (input.is_default === true) {
    await ResumeModel.updateMany(
      { candidate_id: resume.candidate_id, _id: { $ne: resume._id }, is_default: true },
      { $set: { is_default: false } }
    );
  }

  if (input.title !== undefined) resume.title = input.title;
  if (input.summary !== undefined) resume.summary = input.summary;
  if (input.skills !== undefined) resume.skills = input.skills;
  if (input.experiences !== undefined) resume.experiences = input.experiences;
  if (input.educations !== undefined) resume.educations = input.educations;
  if (input.is_default !== undefined) resume.is_default = input.is_default;

  resume.search_normalized = buildResumeSearchNormalized({
    title: resume.title,
    summary: resume.summary,
    skills: resume.skills,
    experiences: resume.experiences,
    educations: resume.educations,
  });

  await resume.save();
  return resume;
}

export async function deleteResume(resumeId: string, requester: AuthUser) {
  const resume = await ResumeModel.findById(resumeId);
  if (!resume) {
    throw new AppError('Không tìm thấy hồ sơ CV', 404, 'RESUME_NOT_FOUND');
  }

  if (resume.candidate_id.toString() !== requester.id) {
    throw new AppError(
      'Bạn không có quyền xóa hồ sơ CV của ứng viên khác',
      403,
      'FORBIDDEN'
    );
  }

  await resume.deleteOne();
  return { _id: resume._id.toString() };
}
