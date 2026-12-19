CREATE TABLE weekly_summaries (
    week_start DATE NOT NULL,
    through_date DATE NOT NULL,
    time_zone VARCHAR(64) NOT NULL,
    content JSON NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,

    PRIMARY KEY (week_start, time_zone)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4;
