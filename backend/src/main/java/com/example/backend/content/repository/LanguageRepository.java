package com.example.backend.content.repository;

import com.example.backend.content.entity.Language;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LanguageRepository extends JpaRepository<Language, Integer> {

	List<Language> findByActiveTrueOrderByIdAsc();
}
