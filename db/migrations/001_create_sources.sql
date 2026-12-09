-- Each row describes one place the app can look for news.
CREATE TABLE sources (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    name VARCHAR(255) NOT NULL,
    source_type ENUM('feed', 'github', 'reviewed_page') NOT NULL,
    location VARCHAR(2048) NOT NULL,

    -- The app will turn the source type and location into a short key to catch duplicates.
    source_key BINARY(32) NOT NULL,
    is_preset BOOLEAN NOT NULL DEFAULT FALSE,
    is_enabled BOOLEAN NOT NULL DEFAULT FALSE,

    -- These fields stay empty until a source check or removal happens.
    last_success_at DATETIME(3) NULL,
    last_error VARCHAR(500) NULL,
    removed_at DATETIME(3) NULL,

    PRIMARY KEY (id),
    UNIQUE KEY uq_sources_source_key (source_key),
    CONSTRAINT chk_sources_is_preset CHECK (is_preset IN (0, 1)),
    CONSTRAINT chk_sources_is_enabled CHECK (is_enabled IN (0, 1))
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4;
