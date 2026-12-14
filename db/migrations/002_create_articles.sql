CREATE TABLE articles (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT,
    title TEXT NOT NULL,
    url TEXT NOT NULL,
    url_key BINARY(32) NOT NULL,
    source VARCHAR(255) NOT NULL,
    published_at DATETIME(3) NULL,
    excerpt MEDIUMTEXT NULL,

    PRIMARY KEY (id),
    UNIQUE KEY uq_articles_url_key (url_key)
) ENGINE=InnoDB DEFAULT CHARACTER SET utf8mb4;
