# Licensed under the MIT License
# https://github.com/craigahobbs/plunk/blob/main/LICENSE


# Download javascript-build
JAVASCRIPT_BUILD_DIR ?= ../javascript-build
define WGET
ifeq '$$(wildcard $(notdir $(1)))' ''
$$(info Downloading $(notdir $(1)))
$$(shell [ -f $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) ] && cp $(JAVASCRIPT_BUILD_DIR)/$(notdir $(1)) . || $(call WGET_CMD, $(1)))
endif
endef
WGET_CMD = if command -v wget >/dev/null 2>&1; then wget -q -c $(1); else curl -f -Os $(1); fi
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/Makefile.base))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/jsdoc.json))
$(eval $(call WGET, https://craigahobbs.github.io/javascript-build/eslint.config.js))


# Set gh-pages source
GHPAGES_SRC := build/app/


# Include javascript-build
USE_JSDOM := 1
include Makefile.base


# The tools are linted, too
ESLINT_ARGS := $(ESLINT_ARGS) tools/


clean:
	rm -rf Makefile.base jsdoc.json eslint.config.js


help:
	@echo '            [app|run]'


.PHONY: app run
run: app
	python3 -m http.server --directory build/app


commit: app
app: doc
	rm -rf build/app/
	mkdir -p build/app/

    # Copy the application, its static files, and its dependencies
	cp -R \
		static/* \
		lib \
		node_modules/bare-script \
		node_modules/picovox \
		build/doc \
		build/app/

    # The song-writing skill - it's generated, and it's published with the application
	$(NODE_SHELL) node tools/skill.js build/app/SKILL.md

    # Fix imports - there is no bundler, so a package import is a relative import
	for FILE in `find build/app/*/lib -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/..\/\1/" -e "s/ from '([^\.])/ from '..\/..\/\1/" \
			-e "s/import\('([^\.])/import('..\/..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done
	for FILE in `find build/app/lib -name '*.js'`; do \
		sed -E -e "s/^import '([^\.])/import '..\/\1/" -e "s/ from '([^\.])/ from '..\/\1/" \
			-e "s/import\('([^\.])/import('..\/\1/" $$FILE > $$FILE.tmp && \
		mv $$FILE.tmp $$FILE; \
	done
