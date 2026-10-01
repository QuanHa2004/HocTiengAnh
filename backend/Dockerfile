# syntax=docker/dockerfile:1

# --- Build: Maven + JDK 21 ---------------------------------------------------
FROM maven:3.9-eclipse-temurin-21 AS build
# Ngữ cảnh build là GỐC repo (xem docker-compose.yml): pom.xml đóng gói
# ../db/migration vào jar, nên trong image cũng dựng lại đúng bố cục đó —
# /build/backend nằm cạnh /build/db/migration.
WORKDIR /build/backend

# Tải dependency trước, tách khỏi mã nguồn: sửa code không phải tải lại thư viện.
COPY backend/pom.xml .
RUN --mount=type=cache,target=/root/.m2 mvn --batch-mode --no-transfer-progress dependency:go-offline

COPY db/migration /build/db/migration
COPY backend/src src
# maven.test.skip: không biên dịch lẫn chạy test — test đã chạy ở CI, và
# integration test cần Docker nên không chạy được bên trong lúc build image.
RUN --mount=type=cache,target=/root/.m2 \
    mvn --batch-mode --no-transfer-progress package -Dmaven.test.skip=true \
 && cp target/backend-*.jar /build/app.jar

# --- Run: chỉ JRE, không kèm Maven hay mã nguồn ------------------------------
FROM eclipse-temurin:21-jre
WORKDIR /app

# Không chạy bằng root. Thư mục ảnh tải lên phải thuộc về user này TRƯỚC khi
# volume được gắn vào, để volume mới tạo thừa hưởng đúng quyền ghi.
RUN useradd --system --uid 10001 --home-dir /app app \
 && mkdir -p /app/storage/media \
 && chown -R app:app /app
USER app

COPY --from=build /build/app.jar app.jar

ENV MEDIA_STORAGE_DIR=/app/storage/media
EXPOSE 8080

# Dành tối đa 75% RAM của container cho heap thay vì mặc định 25%.
ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75", "-jar", "app.jar"]
