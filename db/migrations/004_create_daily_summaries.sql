CREATE TABLE daily_summaries (
    summary_date DATE NOT NULL,
    time_zone VARCHAR(64) NOT NULL,
    content JSON NOT NULL,
    created_at DATETIME(3) NOT NULL,
    updated_at DATETIME(3) NOT NULL,

    PRIMARY KEY (summary_date, time_zone)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4;
