package com.example.backend;

import org.junit.jupiter.api.Test;
import org.springframework.modulith.core.ApplicationModules;
import org.springframework.modulith.docs.Documenter;

/**
 * Kiểm tra kiến trúc modulith — không cần database.
 *
 * verify() làm hỏng build nếu: có vòng phụ thuộc giữa các module, một module chạm
 * vào package nội bộ (entity, repository, service...) của module khác, hoặc phụ
 * thuộc vào module không nằm trong allowedDependencies.
 */
class ModularityTests {

	private final ApplicationModules modules = ApplicationModules.of(BackendApplication.class);

	@Test
	void modulesRespectTheirBoundaries() {
		modules.verify();
	}

	/** Sinh sơ đồ module (PlantUML) và bảng mô tả vào target/spring-modulith-docs. */
	@Test
	void writeDocumentation() {
		new Documenter(modules)
				.writeModulesAsPlantUml()
				.writeIndividualModulesAsPlantUml()
				.writeModuleCanvases();
	}
}
