namespace HospitalCore.Domain.Enums;

public enum SubmissionStatus
{
    IS_PENDING = 0,
    REVIEWER1_ACCEPTED = 1,
    ACCEPTED = 2,
    REJECTED = 3
}

public enum ReviewerDecisionStatus
{
    NONE = 0,
    PENDING = 1,
    ACCEPTED = 2,
    REJECTED = 3
}

public enum PreprocessStatus
{
    NONE = 0,
    QUEUED = 1,
    PREPROCESSED_NPY = 2,
    FAILED = 3
}

public enum ModelVersionStatus
{
    TRAINING = 0,
    ACTIVE = 1,
    GATE_REJECTED = 2,
    FAILED = 3
}
