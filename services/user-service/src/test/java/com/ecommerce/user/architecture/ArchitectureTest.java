package com.ecommerce.user.architecture;

import com.tngtech.archunit.core.importer.ImportOption;
import com.tngtech.archunit.junit.AnalyzeClasses;
import com.tngtech.archunit.junit.ArchTest;
import com.tngtech.archunit.lang.ArchRule;
import org.springframework.stereotype.Controller;
import org.springframework.stereotype.Repository;
import org.springframework.stereotype.Service;
import org.springframework.web.bind.annotation.RestController;

import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.classes;
import static com.tngtech.archunit.lang.syntax.ArchRuleDefinition.noClasses;
import static com.tngtech.archunit.library.Architectures.layeredArchitecture;

/**
 * Architecture tests using ArchUnit.
 * Enforces architectural rules and conventions.
 */
@AnalyzeClasses(
        packages = "com.ecommerce.user",
        importOptions = ImportOption.DoNotIncludeTests.class
)
class ArchitectureTest {

    // ============================================
    // Layer Architecture Rules
    // ============================================

    @ArchTest
    static final ArchRule layerDependencies = layeredArchitecture()
            .consideringAllDependencies()
            .layer("Controller").definedBy("..controller..")
            .layer("Service").definedBy("..service..")
            .layer("Repository").definedBy("..repository..")
            .layer("Model").definedBy("..model..")
            .layer("Config").definedBy("..config..")

            .whereLayer("Controller").mayNotBeAccessedByAnyLayer()
            .whereLayer("Service").mayOnlyBeAccessedByLayers("Controller", "Service")
            .whereLayer("Repository").mayOnlyBeAccessedByLayers("Service");

    // ============================================
    // Naming Conventions
    // ============================================

    @ArchTest
    static final ArchRule controllersShouldBeSuffixed = classes()
            .that().resideInAPackage("..controller..")
            .and().areAnnotatedWith(RestController.class)
            .should().haveSimpleNameEndingWith("Controller");

    @ArchTest
    static final ArchRule servicesShouldBeSuffixed = classes()
            .that().resideInAPackage("..service..")
            .and().areAnnotatedWith(Service.class)
            .should().haveSimpleNameEndingWith("Service");

    @ArchTest
    static final ArchRule repositoriesShouldBeSuffixed = classes()
            .that().resideInAPackage("..repository..")
            .and().areAnnotatedWith(Repository.class)
            .should().haveSimpleNameEndingWith("Repository");

    // ============================================
    // Package Dependencies
    // ============================================

    @ArchTest
    static final ArchRule controllersShouldNotDependOnRepositories = noClasses()
            .that().resideInAPackage("..controller..")
            .should().dependOnClassesThat().resideInAPackage("..repository..");

    @ArchTest
    static final ArchRule servicesShouldNotDependOnControllers = noClasses()
            .that().resideInAPackage("..service..")
            .should().dependOnClassesThat().resideInAPackage("..controller..");

    // ============================================
    // Annotation Rules
    // ============================================

    @ArchTest
    static final ArchRule controllersShouldBeAnnotated = classes()
            .that().resideInAPackage("..controller..")
            .and().haveSimpleNameEndingWith("Controller")
            .should().beAnnotatedWith(RestController.class)
            .orShould().beAnnotatedWith(Controller.class);

    @ArchTest
    static final ArchRule servicesShouldBeAnnotated = classes()
            .that().resideInAPackage("..service..")
            .and().haveSimpleNameEndingWith("Service")
            .and().areNotInterfaces()
            .should().beAnnotatedWith(Service.class);

    // ============================================
    // Entity Rules
    // ============================================

    @ArchTest
    static final ArchRule entitiesShouldResideInModelPackage = classes()
            .that().areAnnotatedWith(jakarta.persistence.Entity.class)
            .should().resideInAPackage("..model.entity..");

    @ArchTest
    static final ArchRule dtosShouldResideInDtoPackage = classes()
            .that().haveSimpleNameEndingWith("Dto")
            .or().haveSimpleNameEndingWith("Request")
            .or().haveSimpleNameEndingWith("Response")
            .should().resideInAPackage("..model.dto..");
}
